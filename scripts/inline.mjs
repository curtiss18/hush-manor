// Folds dist/ into one shareable page: demo/index.html
import fs from "node:fs";
let html = fs.readFileSync("dist/index.html", "utf8");
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (_, f) => `<style>${fs.readFileSync("dist/" + f, "utf8")}</style>`);
let js = "";
html = html.replace(/\s*<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_, f) => { js = fs.readFileSync("dist/" + f, "utf8").replaceAll("</script", "<\\/script"); return ""; });
html = html.replace("</body>", () => `<script type="module">\n${js}\n</script>\n</body>`);
fs.mkdirSync("demo", { recursive: true }); fs.writeFileSync("demo/index.html", html);
console.log("demo/index.html", (html.length / 1024).toFixed(0) + " KB");
