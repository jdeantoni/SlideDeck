import { isPresentation } from '../language/generated/ast';
import type { Presentation } from '../language/generated/ast';
import { HtmlGenerationOptions, HtmlGenerator } from '../generator/html-generator';
import { createSlideDeckServices } from "../language/slide-deck-module";
import { NodeFileSystem } from "langium/node";
import { URI } from "vscode-uri";
import * as path from 'path';
import * as fs from 'fs/promises';
import { InteractiveElementDetector } from '../generator/interactive-element-detector';

export interface CompilationResult {
    html: string;
    slideCount: number;
    error?: string;
    slideIndex?: number;
    slideStartLines?: number[];
    slideEndOffsets?: number[];
    hasTemplate?: boolean;
    imageMappings?: Array<{ start: number; end: number; content: string }>;
    blockMappings?: Array<{ start: number; end: number; content: string; style?: string }>;
    drawingMappings?: Array<{ start: number; end: number; content: string }>;
    hasInteractiveElements?: boolean;
    cssFilePaths?: string[];
}

export interface SlideMapping {
    slideIndex: number;
    startLine: number;
    endLine: number;
}

export class CompilerService {
    private services = createSlideDeckServices(NodeFileSystem).SlideDeck;

    /**
     * Compile SDML content to HTML
     * @param content SDML content
     * @param cursorLine Optional cursor line to determine which slide to display
     * @param sourceFilePath Optional source file path for resolving relative paths (e.g., logos)
     * @param options HTML generation options
     * @param outputHtmlPath Optional output path for generated assets
     * @returns Compilation result with HTML and metadata
     */
    async compile(content: string, cursorLine?: number, sourceFilePath?: string, options?: HtmlGenerationOptions, outputHtmlPath?: string): Promise<CompilationResult> {
        try {
            // Parse the document
            const document = this.services.shared.workspace.LangiumDocumentFactory.fromString(
                content,
                URI.file('memory://temp.sdml')
            );

            // Build the document (validate and link)
            await this.services.shared.workspace.DocumentBuilder.build([document], {
                validationChecks: 'all'
            });

            // Check for lexer errors
            if (document.parseResult.lexerErrors.length > 0) {
                const errors = document.parseResult.lexerErrors
                    .map(e => `Line ${e.line}: ${e.message}`)
                    .join('\n');
                return {
                    html: '',
                    slideCount: 0,
                    error: `Lexer errors:\n${errors}`
                };
            }

            // Check for parser errors
            if (document.parseResult.parserErrors.length > 0) {
                const errors = document.parseResult.parserErrors
                    .map(e => `Line ${e.token.startLine}: ${e.message}`)
                    .join('\n');
                return {
                    html: '',
                    slideCount: 0,
                    error: `Parser errors:\n${errors}`
                };
            }

            // Extract AST
            const presentation = document.parseResult.value as Presentation;
            const cssFilePaths: string[] = [];
            const resolveCss = async (css: string | undefined, cssSourceFilePath: string | undefined): Promise<string | undefined> => {
                if (!css?.startsWith('@file:')) return css;
                const cssPath = css.slice('@file:'.length).trim();
                if (!cssPath || path.isAbsolute(cssPath) || cssPath.includes('\0')) {
                    throw new Error('CSS file must be a non-empty path relative to the presentation or template.');
                }
                if (!cssSourceFilePath) throw new Error('Save the presentation before loading a CSS file.');
                const filePath = path.resolve(path.dirname(cssSourceFilePath), cssPath);
                try {
                    const content = await fs.readFile(filePath, 'utf8');
                    cssFilePaths.push(filePath);
                    return content;
                } catch (error) {
                    throw new Error(`Cannot read CSS file "${cssPath}": ${error instanceof Error ? error.message : String(error)}`);
                }
            };
            if (presentation.templateDefinition) {
                throw new Error('A template definition can only be used through @import.');
            }
            if (presentation.template) {
                if (!sourceFilePath) throw new Error('Save the presentation before importing a template.');
                const declaration = presentation.template.declaration;
                let templateName: string;
                try {
                    templateName = JSON.parse(declaration.slice(declaration.indexOf('"')));
                } catch {
                    throw new Error('Invalid template path in @import.');
                }
                if (!templateName || path.isAbsolute(templateName) || templateName.includes('\0')) {
                    throw new Error('Template path must be a non-empty path relative to the presentation.');
                }
                const templatePath = path.resolve(path.dirname(sourceFilePath), templateName);
                let templateSource: string;
                try {
                    templateSource = await fs.readFile(templatePath, 'utf8');
                } catch (error) {
                    throw new Error(`Cannot read template "${templateName}": ${error instanceof Error ? error.message : String(error)}`);
                }
                const template = this.services.parser.LangiumParser.parse(templateSource);
                if (template.lexerErrors.length || template.parserErrors.length) {
                    const details = [...template.lexerErrors.map(error => `Line ${error.line}: ${error.message}`),
                        ...template.parserErrors.map(error => `Line ${error.token.startLine}: ${error.message}`)].join('\n');
                    throw new Error(`Invalid template "${templateName}":\n${details}`);
                }
                const header = template.value;
                if (!isPresentation(header) || (!header.metadata && !header.templateDefinition) || header.template || header.slides) {
                    throw new Error(`Template "${templateName}" must contain only a metadata header or @template definition.`);
                }
                const overrides = presentation.overrides;
                const templateMetadata = header.metadata ?? header.templateDefinition!.metadata;
                const values = { ...templateMetadata };
                if (overrides) {
                    const keys = ['author', 'title', 'theme', 'logo', 'footer', 'coverImage', 'transition', 'chalkboard',
                        'chalkboardTheme', 'chalkboardBoardmarkerWidth', 'chalkboardChalkWidth',
                        'chalkboardChalkEffect', 'chalkboardSrc', 'chalkboardReadonly', 'chalkboardButtons',
                        'chalkboardTransition'] as const;
                    for (const key of keys) {
                        const value = overrides[key];
                        if (value !== undefined) values[key] = value;
                    }
                }
                const templateCss = await resolveCss(templateMetadata.css, templatePath);
                const presentationCss = await resolveCss(overrides?.css, sourceFilePath);
                values.css = [templateCss, presentationCss].filter((css): css is string => css !== undefined).join('\n');
                if (values.author === undefined || values.title === undefined) {
                    throw new Error(`Template "${templateName}" requires author and title in the template or importing presentation.`);
                }
                if (templateMetadata.coverImage && overrides?.coverImage === undefined &&
                    !/^[a-z][a-z0-9+.-]*:/i.test(templateMetadata.coverImage) &&
                    !path.isAbsolute(templateMetadata.coverImage)) {
                    values.coverImage = path.resolve(path.dirname(templatePath), templateMetadata.coverImage);
                }
                presentation.metadata = { ...values, $container: presentation, $type: 'Metadata', author: values.author, title: values.title };
            }

            if (!presentation.template && presentation.metadata) {
                presentation.metadata.css = await resolveCss(presentation.metadata.css, sourceFilePath);
            }

            // Generate HTML
            const generator = new HtmlGenerator();
            const html = await generator.generateHTML(
                presentation,
                sourceFilePath ? path.resolve(sourceFilePath) : undefined,
                outputHtmlPath ? path.resolve(outputHtmlPath) : undefined,
                options
            );

            // Calculate slide count
            const slideCount = presentation.slides?.slides?.length || 0;

            // Determine which slide to display based on cursor position
            let slideIndex: number | undefined;
            if (cursorLine !== undefined) {
                const slides = presentation.slides?.slides || [];
                slideIndex = 0;
                for (let index = 0; index < slides.length; index++) {
                    const node = slides[index].$cstNode;
                    if (node && node.range.start.line <= cursorLine) {
                        slideIndex = index;
                    }
                }
            }

            return {
                html,
                slideCount,
                slideIndex,
                slideStartLines: (presentation.slides?.slides || []).map(slide => slide.$cstNode?.range.start.line ?? 0),
                slideEndOffsets: (presentation.slides?.slides || []).map(slide => slide.$cstNode?.end ?? -1),
                imageMappings: generator.getImageMappings(),
                blockMappings: generator.getBlockMappings(),
                drawingMappings: generator.getDrawingMappings(),
                cssFilePaths,
                hasInteractiveElements: InteractiveElementDetector.hasInteractiveElements(presentation)
            };

        } catch (error) {
            return {
                html: '',
                slideCount: 0,
                error: error instanceof Error ? error.message : String(error)
            };
        }
    }

    /**
     * Get the slide index for a given line number
     * @param content SDML content
     * @param lineNumber Line number (0-based)
     * @returns Slide index (0-based, not counting template)
     */
    getSlideIndexFromLine(content: string, lineNumber: number): number {
        const lines = content.split('\n');
        const slideMappings = this.buildSlideMappings(lines);

        // Find which slide contains this line
        for (const mapping of slideMappings) {
            if (lineNumber >= mapping.startLine && lineNumber <= mapping.endLine) {
                return mapping.slideIndex;
            }
        }

        // Default to first slide if not found
        return 0;
    }

    /**
     * Build mappings of line ranges to slide indices
     * @param lines Array of content lines
     * @returns Array of slide mappings
     */
    private buildSlideMappings(lines: string[]): SlideMapping[] {
        const mappings: SlideMapping[] = [];
        let currentSlideIndex = 0;
        let currentSlideStart = -1;
        let inMetadata = false;
        let inTemplate = false;
        let firstTemplateSeparator = -1;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();

            // Detect metadata block (starts with { at line 0)
            if (i === 0 && line.startsWith('{')) {
                inMetadata = true;
                continue;
            }

            // End of metadata
            if (inMetadata && line.startsWith('}')) {
                inMetadata = false;
                continue;
            }

            // Skip lines inside metadata
            if (inMetadata) {
                continue;
            }

            // Detect template separator (---)
            if (line === '---') {
                if (firstTemplateSeparator === -1) {
                    // First --- encountered - start of template
                    firstTemplateSeparator = i;
                    inTemplate = true;
                } else {
                    // Second --- encountered - end of template
                    inTemplate = false;
                }
                continue;
            }

            // Detect first slide separator after template
            // This means template had only one separator and ends here
            if (inTemplate && line === '===') {
                inTemplate = false;
                // Don't process this === yet, it will be processed in next iteration
            }

            // Skip lines inside template
            if (inTemplate) {
                continue;
            }

            // Initialize slide start if not set
            if (currentSlideStart === -1 && line !== '' && line !== '===') {
                currentSlideStart = i;
            }

            // Detect slide separator (===)
            if (line === '===') {
                if (currentSlideStart !== -1) {
                    // End current slide
                    mappings.push({
                        slideIndex: currentSlideIndex,
                        startLine: currentSlideStart,
                        endLine: i - 1
                    });
                    currentSlideIndex++;
                    currentSlideStart = -1; // Reset for next slide
                }
            }
        }

        // Add the last slide if there's content
        if (currentSlideStart !== -1 && currentSlideStart < lines.length) {
            mappings.push({
                slideIndex: currentSlideIndex,
                startLine: currentSlideStart,
                endLine: lines.length - 1
            });
        }

        return mappings;
    }
}
