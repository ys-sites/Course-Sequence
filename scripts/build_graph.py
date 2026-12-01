"""Build the local Graphify index of site code, page dependencies and source documents."""

from html.parser import HTMLParser
from pathlib import Path

from graphify.analyze import god_nodes, suggest_questions, surprising_connections
from graphify.build import build_from_json
from graphify.cluster import cluster, score_all
from graphify.detect import detect
from graphify.export import to_html, to_json
from graphify.extract import extract
from graphify.report import generate


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "graphify-out"


class PageAssets(HTMLParser):
    """Record local script and stylesheet references with their source line."""

    def __init__(self):
        super().__init__()
        self.assets = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        src = attrs.get("src") if tag == "script" else None
        if tag == "link" and attrs.get("rel") == "stylesheet":
            src = attrs.get("href")
        if src and (ROOT / src).is_file():
            self.assets.append((src, self.getpos()[0]))


def main():
    OUT.mkdir(exist_ok=True)
    # .graphifyignore scopes detection. Include the structure of Markdown sources
    # and the actual HTML entry points without requiring any external model.
    corpus = detect(ROOT, gitignore=False)
    files = corpus["files"]
    docs = [Path(p) for p in files["document"]]
    sources = [Path(p) for p in files["code"]] + [p for p in docs if p.suffix == ".md"]
    index = extract(sources, root=ROOT, cache_root=ROOT, parallel=False)
    file_ids = {n["source_file"]: n["id"] for n in index["nodes"]
                if n.get("label") == Path(n["source_file"]).name}

    def file_node(source):
        if source not in file_ids:
            file_ids[source] = "asset:" + source
            index["nodes"].append(dict(id=file_ids[source], label=source, source_file=source,
                                       file_type="code", source_location="L1", _origin="ast"))
        return file_ids[source]

    for page in (p for p in docs if p.suffix == ".html"):
        parser = PageAssets()
        parser.feed(page.read_text(encoding="utf-8"))
        name = page.relative_to(ROOT).as_posix()
        for asset, line in parser.assets:
            index["edges"].append(dict(source=file_node(name), target=file_node(asset),
                                       relation="loads", confidence="EXTRACTED", source_file=name,
                                       source_location=f"L{line}", weight=1.0, _origin="ast"))

    graph = build_from_json(index, root=ROOT, directed=True)
    communities = cluster(graph)
    labels = {}
    for group, members in communities.items():
        hub = max(members, key=lambda node: graph.degree(node))
        labels[group] = graph.nodes[hub].get("label", hub)
    to_json(graph, communities, str(OUT / "graph.json"), force=True, community_labels=labels)
    to_html(graph, communities, str(OUT / "graph.html"), community_labels=labels)
    report = generate(graph, communities, score_all(graph, communities), labels,
                      god_nodes(graph), surprising_connections(graph, communities), corpus,
                      {"input": 0, "output": 0}, ROOT.name,
                      suggested_questions=suggest_questions(graph, communities, labels))
    (OUT / "GRAPH_REPORT.md").write_text(report, encoding="utf-8")
    print(f"{len(graph.nodes)} nodes, {len(graph.edges)} edges. Open {OUT / 'graph.html'}")


if __name__ == "__main__":
    main()
