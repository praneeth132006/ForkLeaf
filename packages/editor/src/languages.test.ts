import { describe, expect, it } from "vitest";
import { all, createLowlight } from "lowlight";
import { CODE_LANGUAGES, GRAMMAR_ALIASES, canonicalLanguage, detectLanguage } from "./languages";
import { codeText, isLoneStatement, looksLikeCode } from "./paste";

/** Ordinary snippets, the kind people copy out of docs, answers and editors. */
const SNIPPETS: [language: string, name: string, code: string][] = [
  [
    "python",
    "script",
    `import requests\n\n\n# Fetch the page\nurl = "https://example.com"\nfor i in range(3):\n    r = requests.get(url)\n    print(r.status_code)`,
  ],
  ["python", "short", `x = 5\ny = 10\nprint(x + y)`],
  [
    "python",
    "SQL in a string",
    `import sqlite3\nconn = sqlite3.connect("a.db")\nrows = conn.execute("SELECT id FROM users WHERE id = 1")\nprint(rows)`,
  ],
  [
    "python",
    "class",
    `class Dog(Animal):\n    def __init__(self, name: str):\n        self.name = name`,
  ],
  [
    "python",
    "mostly comments",
    `# Step one of the setup\n# Step two of the setup\n# Step three\ndef main():\n    return None`,
  ],
  [
    "javascript",
    "express",
    `const express = require("express");\nconst app = express();\napp.get("/", (req, res) => res.send("hi"));\napp.listen(3000);`,
  ],
  [
    "javascript",
    "react",
    `import { useState } from "react";\n\nexport default function Counter() {\n  const [n, setN] = useState(0);\n  return <button className="b" onClick={() => setN(n + 1)}>{n}</button>;\n}`,
  ],
  ["javascript", "loop", `for (let i = 0; i < 10; i++) {\n  console.log(i);\n}`],
  [
    "typescript",
    "interface",
    `interface User {\n  id: number;\n  name: string;\n}\nconst u: User = { id: 1, name: "a" };`,
  ],
  [
    "typescript",
    "function",
    `export async function load(id: string): Promise<Note> {\n  const res = await fetch(id);\n  return res.json();\n}`,
  ],
  [
    "java",
    "hello",
    `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello");\n    }\n}`,
  ],
  ["java", "method", `private int add(int a, int b) {\n    String s = "x";\n    return a + b;\n}`],
  ["c", "hello", `#include <stdio.h>\n\nint main(void) {\n    printf("hi\\n");\n    return 0;\n}`],
  [
    "c",
    "pointers",
    `#include <stdlib.h>\nstruct node {\n  int value;\n  struct node *next;\n};\nint *p = malloc(sizeof(int));`,
  ],
  [
    "cpp",
    "hello",
    `#include <iostream>\nusing namespace std;\nint main() {\n    cout << "hi" << endl;\n    return 0;\n}`,
  ],
  ["cpp", "vector", `#include <vector>\nint main() {\n  std::vector<int> v = {1, 2};\n}`],
  [
    "csharp",
    "hello",
    `using System;\n\nclass Program {\n    static void Main(string[] args) {\n        Console.WriteLine("Hello");\n    }\n}`,
  ],
  [
    "csharp",
    "properties",
    `public class User\n{\n    public int Id { get; set; }\n    public string Name { get; set; }\n}`,
  ],
  ["go", "hello", `package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("hi")\n}`],
  ["go", "fragment", `res, err := http.Get(url)\nif err != nil {\n\treturn err\n}`],
  ["rust", "hello", `fn main() {\n    let name = "x";\n    println!("hi {}", name);\n}`],
  [
    "swift",
    "view",
    `import SwiftUI\n\nstruct ContentView: View {\n    var body: some View {\n        Text("Hello")\n    }\n}`,
  ],
  [
    "swift",
    "function",
    `func greet(name: String) -> String {\n    let message = "Hi \\(name)"\n    return message\n}`,
  ],
  ["kotlin", "hello", `fun main() {\n    val name = "x"\n    println("Hi $name")\n}`],
  [
    "scala",
    "object",
    `object Main extends App {\n  val x = 5\n  def add(a: Int, b: Int): Int = a + b\n  println(add(x, 1))\n}`,
  ],
  [
    "dart",
    "flutter",
    `import 'package:flutter/material.dart';\n\nvoid main() {\n  runApp(const MyApp());\n}`,
  ],
  ["ruby", "class", `class Dog\n  def bark\n    puts "woof"\n  end\nend`],
  ["ruby", "block", `[1, 2, 3].each do |n|\n  puts n\nend`],
  ["php", "page", `<?php\n$name = "x";\necho "Hello $name";\n?>`],
  ["lua", "function", `local function add(a, b)\n  return a + b\nend\nprint(add(1, 2))`],
  ["elixir", "module", `defmodule Math do\n  def add(a, b) do\n    a + b\n  end\nend`],
  [
    "haskell",
    "function",
    `factorial :: Integer -> Integer\nfactorial 0 = 1\nfactorial n = n * factorial (n - 1)`,
  ],
  ["perl", "script", `use strict;\nuse warnings;\nmy $x = 5;\nprint "$x\\n";`],
  ["r", "script", `library(ggplot2)\nx <- c(1, 2, 3)\nmean(x)`],
  ["sql", "select", `SELECT id, name\nFROM users\nWHERE age > 18\nORDER BY name`],
  ["sql", "create", `CREATE TABLE users (\n  id INT PRIMARY KEY,\n  name VARCHAR(50) NOT NULL\n);`],
  [
    "html",
    "page",
    `<!DOCTYPE html>\n<html>\n<head><script>const a = 1; console.log(a);</script></head>\n<body><p>Hi</p></body>\n</html>`,
  ],
  ["html", "fragment", `<div class="card">\n  <h2>Title</h2>\n  <p>Text</p>\n</div>`],
  ["css", "rule", `.card {\n  color: red;\n  padding: 8px;\n}`],
  ["css", "element", `body {\n  margin: 0;\n  font-family: sans-serif;\n}`],
  [
    "powershell",
    "pipeline",
    `$files = Get-ChildItem -Path C:\\\\\n$files | Where-Object { $_.Length -gt 1 }`,
  ],
  ["bash", "commands", `npm install\nnpm run dev`],
  ["bash", "loop", `for f in *.txt; do\n  echo "$f"\ndone`],
  ["bash", "git", `git add .\ngit commit -m "import the new class"\ngit push origin main`],
  ["json", "object", `{\n  "name": "x",\n  "version": "1.0.0"\n}`],
  [
    "yaml",
    "workflow",
    `name: CI\non: push\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4`,
  ],
  ["dockerfile", "node", `FROM node:20\nWORKDIR /app\nCOPY . .\nRUN npm ci`],
  ["diff", "patch", `diff --git a/a.js b/a.js\n@@ -1,2 +1,2 @@\n-const a = 1;\n+const a = 2;`],
];

describe("detecting the language of a snippet", () => {
  it.each(SNIPPETS)("%s — %s", (language, _name, code) => {
    expect(detectLanguage(code)).toBe(language);
    expect(looksLikeCode(code)).toBe(true);
  });
});

describe("writing is not code", () => {
  it.each([
    "Name: Priya\nRole: Engineer\nCity: Pune",
    "Select a plan from the list.\nThen create an account.",
    "Let me know if this works.\nI will import the notes tomorrow.",
    "Buy milk\nCall the bank\nGit course on Friday",
    "The class starts at nine; bring a laptop.\nReturn the books by Friday.",
    "# Trip\n- pack bags\n- book train\n- print tickets",
    "git is a version control system\nnode is a runtime for JavaScript code",
  ])("%j", (text) => {
    expect(looksLikeCode(text)).toBe(false);
  });
});

describe("one line on its own", () => {
  it.each([
    "const total = 5;",
    'console.log("hi");',
    "SELECT * FROM users;",
    "import java.util.List;",
  ])("%s is code", (line) => expect(isLoneStatement(line)).toBe(true));

  it.each([
    "npm install",
    "Meeting at 4pm (bring notes)",
    "See you soon;",
    "`const a = 1;`",
    "let me go (later)",
  ])("%s is not", (line) => expect(isLoneStatement(line)).toBe(false));
});

describe("the language list", () => {
  const labels = CODE_LANGUAGES.map(({ label }) => label);

  it("is in alphabetical order, with nothing twice", () => {
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, "en")));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("holds coding languages only", () => {
    const ids = CODE_LANGUAGES.map(({ id }) => id);
    for (const format of ["json", "yaml", "markdown", "diff", "plaintext", "dockerfile"]) {
      expect(ids).not.toContain(format);
    }
  });

  it("can highlight every one of them", () => {
    const lowlight = createLowlight(all);
    lowlight.registerAlias(GRAMMAR_ALIASES);
    for (const { id } of CODE_LANGUAGES) expect(lowlight.registered(id), id).toBe(true);
  });

  it("knows the other names for them", () => {
    expect(canonicalLanguage("py")).toBe("python");
    expect(canonicalLanguage("tsx")).toBe("typescript");
    expect(canonicalLanguage("html")).toBe("html");
    expect(canonicalLanguage("shellscript")).toBe("bash");
    expect(canonicalLanguage("toml")).toBe("toml");
  });
});

it("keeps the blank lines a program has inside it", () => {
  expect(codeText("\r\n    a = 1\r\n\r\n\r\nb = 2\n\n")).toBe("    a = 1\n\n\nb = 2");
});
