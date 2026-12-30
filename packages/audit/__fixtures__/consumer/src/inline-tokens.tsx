// The same tokens, reached from source code: strings are where they live, so
// the literal blanking that hides import decoys must not hide these.
const name = "accent";

export const inset = { padding: "var(--zui-radius-card)" };
export const primitive = `1px solid var(--zui-gray-50)`;
// Decoys: a comment, var(--zui-color-in-a-comment), and a name built at run
// time, which no static scan can know.
export const dynamic = `var(--zui-color-${name})`;
