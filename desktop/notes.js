// The notes for one version out of CHANGELOG.md, as plain text: [{ title: "Added", items: [...] }].
function notesFor(markdown, version) {
  const groups = [];
  let inside = false;
  for (const line of String(markdown).split(/\r?\n/)) {
    if (line.startsWith("## ")) inside = line.startsWith(`## [${version}]`);
    else if (!inside) continue;
    else if (line.startsWith("### ")) groups.push({ title: line.slice(4).trim(), items: [] });
    else if (line.startsWith("- ")) {
      if (!groups.length) groups.push({ title: "Changes", items: [] });
      groups.at(-1).items.push(line.slice(2).replace(/\*\*|`/g, "").trim());
    }
  }
  return groups;
}

module.exports = { notesFor };
