# IDE and Output Syntax Guide

## How the IDE/Output Syntax Works

The SlideDeck language supports embedding interactive code editors with output references using this pattern:

````
::: {calque: 1, horizontal-margin: 0, vertical-margin: 50}
,,,ide <language>
```
<code content>
```
output : "<output-id>",,,
::: end
````

### Grammar Rules

From the Langium grammar:

```langium
Editor:
    IDE_START language=EditorLanguage
    (placeholder=CODE_BLOCK)?
    ('output' ':' output=[Output:STRING])?
    IDE_DELIMITER;

Output:
    'output' ':' id=STRING;

terminal IDE_START: /,,,ide/;
terminal IDE_DELIMITER: /,,,/;
```

### Key Points

1. **IDE_START**: Starts with `,,,ide <language>` where language is `python`, `sql`, or `javascript`
2. **Code Block**: Wrapped in triple backticks (`` ``` ``)
3. **Output Reference**: `output : "<id>"` can appear after the code block
4. **IDE_DELIMITER**: Ends with `,,,` (three commas)
5. **Output**: Declare `output : "<id>"` separately in the same document. Styled blocks are optional.

### Valid Examples

#### Python with Output
````
::: {calque: 1, horizontal-margin: 0, vertical-margin: 50}
,,,ide python 
```
def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)

print(fibonacci(5))    
```
output : "python-output",,,
::: end
````

#### Side-by-Side Layout
````
::: {calque: 1, horizontal-margin: -50, vertical-margin: 200}
,,,ide python
```
#!/usr/bin/env python3
import matplotlib.pyplot as plt
import numpy as np

x = np.linspace(0, 10, 100)
y = np.sin(x)

plt.plot(x, y, 'b-', linewidth=2)
plt.title('Simple Sinus')
plt.xlabel('x')
plt.ylabel('sin(x)')
plt.grid(True, alpha=0.3)
plt.show()
```
output : "python-output-2",,,
::: end

::: {calque: 1, horizontal-margin: 500, vertical-margin: 200}
output : "python-output-2"
::: end
````

#### JavaScript
````
::: {calque: 1, horizontal-margin: -50, vertical-margin: 130}
,,,ide javascript
```
#!/usr/bin/env node

function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

for (let i = 0; i < 5; i++) {
  console.log(`F(${i}) = ${fibonacci(i)}`);
}
```
output : "javascript-output",,,
::: end

::: {calque: 1, horizontal-margin: -50, vertical-margin: 500}
output : "javascript-output"
::: end
````

#### SQL
````
::: {calque: 1, horizontal-margin: 500, vertical-margin: 130}
,,,ide sql 
```
CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(50));
INSERT INTO users (id, name) VALUES (1, 'Alice');
SELECT * FROM users;
```
output : "sql-output",,,
::: end

::: {calque: 1, horizontal-margin: 500, vertical-margin: 500}
output : "sql-output"
::: end
````

## Supported Languages

The IDE supports three languages:

| Language   | Token      | Use Case |
|----------|-----------|----------|
| Python   | `ide python` | Data science, scripting, algorithms |
| JavaScript | `ide javascript` | Web development, client-side code |
| SQL      | `ide sql` | Database queries, data manipulation |

## Common Issues & Solutions

### Issue: Code doesn't appear in editor
- **Check**: Language is spelled correctly (`python`, not `Python`)
- **Check**: Code fence uses triple backticks, not tildes

### Issue: Output reference not working
- **Check**: Output ID uses straight double quotes and matches a separate output declaration.
- **Check**: The editor ends with three commas, as in `output : "id",,,`.

### Issue: Multiple editors on same slide
- **Solution**: Each editor needs a unique output ID: `"output-1"`, `"output-2"`, etc.

## Testing Your Syntax

To verify your SlideDeck compiles correctly:

```bash
npm test
```

Or compile a specific file:

```bash
npm run build
node out/cli/main.js compile your-file.slidedeck -o output.html
```

## See Also

- [User Guide](GUIDE_UTILISATEUR.md) - Complete syntax reference
- [Example](examples/sdml/19-integrated-ide.slidedeck) - Full working example
- [Langium Grammar](src/language/slide-deck.langium) - Grammar definition
