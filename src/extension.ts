import * as vscode from 'vscode';
import * as path from 'path';
import {
    LanguageClient, LanguageClientOptions, ServerOptions, TransportKind
} from 'vscode-languageclient/node';
import { PreviewManager } from './vscode/preview';
import { compileHtml } from './vscode/compile';
import { exportPdf } from './vscode/export-pdf';
import { registerImagePaste } from './vscode/image-paste';
import { startPresentation } from './vscode/start';
import { registerFenceHighlighting } from './vscode/fence-highlighting';
import { exportCardStyles } from './vscode/export-card-styles';

let client: LanguageClient;

// This function is called when the extension is activated.
export function activate(context: vscode.ExtensionContext): void {
    client = startLanguageClient(context);
    const previews = new PreviewManager();
    context.subscriptions.push(previews);
    context.subscriptions.push(registerFenceHighlighting());
    context.subscriptions.push(vscode.commands.registerCommand('slidedeck.openPreview', () => previews.open()));
    context.subscriptions.push(vscode.commands.registerCommand('slidedeck.compileHtml', compileHtml));
    context.subscriptions.push(vscode.commands.registerCommand('slidedeck.exportPdf', exportPdf));
    context.subscriptions.push(vscode.commands.registerCommand('slidedeck.startPresentation', startPresentation));
    context.subscriptions.push(vscode.commands.registerCommand('slidedeck.exportCardStyles', exportCardStyles));
    const imagePaste = registerImagePaste();
    if (imagePaste) context.subscriptions.push(imagePaste);
}

// This function is called when the extension is deactivated.
export function deactivate(): Thenable<void> | undefined {
    if (client) {
        return client.stop();
    }
    return undefined;
}

function startLanguageClient(context: vscode.ExtensionContext): LanguageClient {
    const serverModule = context.asAbsolutePath(path.join('out', 'language', 'main'));
    // The debug options for the server
    // --inspect=6009: runs the server in Node's Inspector mode so VS Code can attach to the server for debugging.
    // By setting `process.env.DEBUG_BREAK` to a truthy value, the language server will wait until a debugger is attached.
    const debugOptions = { execArgv: ['--nolazy', `--inspect${process.env.DEBUG_BREAK ? '-brk' : ''}=${process.env.DEBUG_SOCKET || '6009'}`] };

    // If the extension is launched in debug mode then the debug server options are used
    // Otherwise the run options are used
    const serverOptions: ServerOptions = {
        run: { module: serverModule, transport: TransportKind.ipc },
        debug: { module: serverModule, transport: TransportKind.ipc, options: debugOptions }
    };

    const fileSystemWatcher = vscode.workspace.createFileSystemWatcher('**/*.{slidedeck,sdml}');
    context.subscriptions.push(fileSystemWatcher);

    // Options to control the language client
    const clientOptions: LanguageClientOptions = {
        documentSelector: [{ scheme: 'file', language: 'slidedeck' }, { scheme: 'untitled', language: 'slidedeck' }],
        synchronize: {
            // Notify the server about file changes to files contained in the workspace
            fileEvents: fileSystemWatcher
        }
    };

    // Create the language client and start the client.
    const client = new LanguageClient(
        'slide-deck',
        'SlideDeck Language Server',
        serverOptions,
        clientOptions
    );

    // Start the client. This will also launch the server
    client.start();
    return client;
}
