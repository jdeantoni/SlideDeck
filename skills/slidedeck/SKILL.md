---
name: slidedeck
description: Create, edit, or troubleshoot SlideDeck presentations and reusable templates in .slidedeck or .sdml files. Use when working with SlideDeck syntax, layouts, cards, CSS, animations, or generated presentations.
---

# SlideDeck presentations

Use the documentation and examples packaged with this skill's extension. The
paths below are relative to this file, not to the user's workspace:

- [Reference](../../REFERENCE.md): syntax, metadata, templates, CSS, media,
  animations, and compilation. Consult the relevant sections for the task.
- [Basic presentation](../../examples/sdml/01-simple-markdown.slidedeck)
- [Fragments](../../examples/sdml/16-fragments.slidedeck)
- [Template import](../../examples/sdml/22-template-import.slidedeck) and its
  [shared header](../../examples/templates/shared-header.slidedeck)
- [Cards and Auto-Animate](../../examples/sdml/24-cards.slidedeck) and its
  [card template](../../examples/templates/card-theme.slidedeck)

## Workflow

1. For an existing presentation, inspect its source, imported templates,
   referenced CSS and assets before editing. Preserve its content, style,
   paths, and behavior unless the request calls for changes.
2. Consult the relevant reference sections and examples rather than inventing
   syntax. A presentation normally has metadata followed by slides separated
   by `===`; styled blocks close with `::: end`. Metadata fields have a fixed
   order. Imports and CSS file paths are relative to the file declaring them.
3. Keep slides readable and use built-in cards, layouts, and animation only
   when appropriate. For card customization, presentation CSS is appended
   after template CSS and the usual CSS cascade applies. Respect reduced-motion
   preferences and do not rely on color alone to convey status.
4. Validate the saved presentation. When Node.js is available, the installed
   extension contains `out/cli/main.js` relative to the extension root (two
   directories above this skill). Run its `compile` command with the actual
   source path and a disposable output path, for example:

   ```sh
   node "/path/to/extension/out/cli/main.js" compile "/path/to/talk.slidedeck" -o "/path/to/check.html"
   ```

   Choose a new output path and do not overwrite user files. Compilation may
   create an adjacent assets directory; preserve existing files and clean up
   only artifacts created for the check. Alternatively use the SlideDeck VS
   Code preview or Generate HTML command. Compilation catches syntax and
   import errors, but does not prove visual layout or interactive behavior.
5. When possible, inspect the rendered slides and requested interactions. Check
   local assets in the intended output location, since relative URLs depend on
   it. Report any validation that could not be performed.
