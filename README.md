# SlideDeck

**Your ideas, your editor, your slides.** Write in VS Code and watch your
presentation come to life beside your text. Arrange visually, bring code to
life, and share a polished presentation without leaving your editor.

[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=slidedeck.slidedeck)
 · [Try the tutorial](https://jdeantoni.github.io/SlideDeck/tutorial.html)
 · [Explore feature examples](https://jdeantoni.github.io/SlideDeck/features.html)

![SlideDeck in VS Code: slide source on the left and live preview on the right](docs/images/live-preview.png)

*Write on the left. See the slide on the right. [Try this example](docs/examples/showcase.slidedeck).*

## A smoother way to make slides

### Write and preview, side by side

Create a `.slidedeck` file and open **SlideDeck: Open Preview to the Side**.
The preview updates as you type, even before you save, and follows your cursor
to the current slide. Double-click slide content to jump back to its source.
Syntax highlighting, completion, diagnostics and snippets make writing easy.

### Layout by eye, not by guessing

![SlideDeck preview with Edit layout active and a styled block outlined for dragging](docs/images/layout-editing.png)

Turn on **Edit layout** and drag images or styled blocks directly in the
preview. Select an image and drag its corner to resize it; hold **Shift** to
keep its proportions. SlideDeck writes your changes back to the source as
undoable edits.

Need a picture? Copy a screenshot or image file and paste it into your saved
slide source. SlideDeck saves it in an `img` folder and inserts the reference.
Use **Draw** in the preview to add arrows, shapes or pen strokes, then
**Save fragments** to turn them into revealable steps.
For an editable illustration, choose **Insert drawing** instead. It saves
the shapes and their fill and border styles in the slide source; double-click
the resulting picture in the preview to edit it again. Shapes can be grouped,
and they animate between `{auto-animate}` slides.

### Code that tells a story

![A SlideDeck slide with an interactive JavaScript editor and its output](docs/images/live-code.png)

*Run JavaScript in the slide itself. [Try this example](docs/examples/code-demo.slidedeck).*

- **Highlight:** show syntax-highlighted code in your slides.
- **Animate:** reveal code line by line, or highlight blocks, functions or
  classes as you explain. Synchronize explanations with each step.
- **Run:** embed an editable code editor and output in your presentation for
  JavaScript, Python or SQL.

See the [code examples](https://jdeantoni.github.io/SlideDeck/features.html#code)
and [interactive editor example](https://jdeantoni.github.io/SlideDeck/features.html#interactive).

### Ready to present or share

![The example slide exported as a standalone HTML presentation](docs/images/exported-slide.png)

*The same slide, ready to present in a browser.*

The buttons above your source put the whole workflow within reach:

| Action | What it does |
| --- | --- |
| **Open Preview to the Side** | See your slides while you edit. |
| **Generate HTML** | Choose where to save your browser-ready presentation. |
| **Export PDF** | Capture slides and fragment steps in a PDF. |
| **Start Presentation** | Generate HTML and open it in a browser. |

Use themes, reusable templates, columns, images, video, tables and LaTeX to
make the deck yours. Add transitions, fragments, quizzes, QR codes or a
chalkboard when you need more interaction.

## Get started in a minute

1. **Install** SlideDeck from the Extensions view in VS Code, or use the
   [Marketplace page](https://marketplace.visualstudio.com/items?itemName=slidedeck.slidedeck).
2. **Create and save** a file called `talk.slidedeck` and paste in:

   ```slidedeck
   {
     author: "Your Name"
     title: "My first presentation"
     theme: "white"
   }
   ===
   # Hello, SlideDeck
   Write your ideas in **plain text**.
   ===
   ## What's next?
   - Add an image
   - Try the live preview
   - Share your slides
   ```

3. **Preview** by clicking **Open Preview to the Side** in the editor title
   bar. Edit your text and watch the slides update.
4. **Present or share** with **Start Presentation**, **Generate HTML**, or
   **Export PDF**.

The same actions are available from the Command Palette: search for
`SlideDeck`. Existing `.sdml` files are supported too.

Type `sdml-` to explore the snippets, or follow the
[hands-on tutorial](https://jdeantoni.github.io/SlideDeck/tutorial.html) to
add an image, arrange it, animate your ideas and draw on a slide.

The extension also contributes a `slidedeck` agent skill with syntax guidance,
examples, and validation steps. In supported VS Code agent sessions, it can be
selected automatically for SlideDeck tasks or invoked as `/slidedeck`. Skill
availability depends on the VS Code version and agent harness.

## Good to know

- The extension supports VS Code 1.67 or later; image pasting requires
  VS Code 1.97 or later and a saved local source file on the extension host.
- Open a trusted workspace for the preview. The preview and some presentation
  features load libraries from the internet; embedded code editors and their
  Python and SQL runtimes require a connection.
- PDF export requires [DeckTape](https://github.com/astefanutti/decktape)
  installed separately. Starting a presentation opens Firefox by default and
  requires a local VS Code extension host; the browser can be configured.
- Layout editing supports images and styled blocks, not every slide element.
  See the [reference](REFERENCE.md#vs-code-native-editor-and-preview) for
  details and limitations. Save the source to keep layout and drawing
  changes, and keep its `img` folder with it.

## Documentation

- [Getting started](https://jdeantoni.github.io/SlideDeck/guide.html)
- [Step-by-step tutorial](https://jdeantoni.github.io/SlideDeck/tutorial.html)
- [Feature examples and live previews](https://jdeantoni.github.io/SlideDeck/features.html)
- [Full reference, CLI and advanced usage](REFERENCE.md)
- [User guide (French)](GUIDE_UTILISATEUR.md)
- [Developer guide](DEV_MODE.md) and [technical report (French)](docs/RAPPORT.md)

## Credits and license

SlideDeck is a fork of [SlideDeckML](https://github.com/RoxaneBacon/sse-dsl-SlideDeckML),
originally created by [Roxane Bacon](https://github.com/RoxaneBacon),
[Baptiste Lacroix](https://github.com/BaptisteLacroix),
[Baptiste Royer](https://github.com/BaptisteRoyer24), and
[Théo Vidal](https://github.com/Dalvii) as a university project supervised by
[Julien Deantoni](https://github.com/jdeantoni), who maintains this fork.

Released under the [MIT License](LICENSE).
