You are building a web app in the current directory, a Next.js project with Tailwind CSS and shadcn/ui already installed.

Read `{{INPUT_DIR}}/brief.md` and build all five routes it describes.

{{DESIGN_INPUT}}

Use the product brief to choose features and data. Transfer presentation patterns to matching roles. A visual reference alone does not add product requirements; keep reference-only features out of the implementation brief and interface.

Rules:

- Work only in the current directory and read only `{{INPUT_DIR}}`. Do not look at other directories, other runs or the network.
- Do not add, remove or upgrade dependencies.
- Use the installed shadcn/ui components and adapt their theme where the design input asks for it.
- Run `npm run build` until it succeeds. Do not start a server and do not take screenshots.
- When you are done, write `GENERATION_NOTES.md` at the project root: which design-input files you read fully, which you read partially, and every decision you made without guidance.
