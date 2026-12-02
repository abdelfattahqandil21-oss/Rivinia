import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const excludeConsole = args.includes('--exclude-devtools-console');

for (const path of args.filter((arg) => arg !== '--exclude-devtools-console')) {
  const { snapshot, nodes, edges, strings } = JSON.parse(readFileSync(path, 'utf8'));
  const { node_fields: nf, node_types: nt, edge_fields: ef, edge_types: et } = snapshot.meta;
  const parents = new Map();
  const targets = new Map();
  let detachedTables = 0;
  const detachedness = nf.indexOf('detachedness');
  let edge = 0;
  for (let node = 0; node < nodes.length; node += nf.length) {
    if (nodes[node + detachedness] === 2 && /^<table[ >]/.test(strings[nodes[node + 1]])) {
      detachedTables++;
    }
    const end = edge + nodes[node + nf.indexOf('edge_count')] * ef.length;
    for (; edge < end; edge += ef.length) {
      const type = et[0][edges[edge]];
      const name =
        type === 'element' || type === 'hidden'
          ? String(edges[edge + 1])
          : strings[edges[edge + 1]];
      const destination = edges[edge + 2];
      if (name === 'rvHardeningOrdinal' || name === 'rvRetiredHeapMarker') {
        const marker = strings[nodes[destination + 1]];
        targets.set(node, /^retired-\d+$/.test(marker) ? marker : undefined);
      }
      if (type === 'weak' || (excludeConsole && name.includes('DevTools console'))) continue;
      const references = parents.get(destination) ?? [];
      references.push({ node, name, type });
      parents.set(destination, references);
    }
  }
  console.log(JSON.stringify({ path, detachedTables, markedTables: targets.size }));
  for (const [target, marker] of targets) {
    const next = new Map();
    const queue = [target];
    const visited = new Set(queue);
    for (let i = 0; i < queue.length; i++) {
      const node = queue[i];
      if (node === 0) break;
      for (const edge of parents.get(node) ?? []) {
        if (visited.has(edge.node)) continue;
        visited.add(edge.node);
        queue.push(edge.node);
        next.set(edge.node, { destination: node, name: edge.name, type: edge.type });
      }
    }
    const chain = [];
    for (let node = 0; next.has(node);) {
      const edge = next.get(node);
      chain.push({ type: nt[0][nodes[node]], node: strings[nodes[node + 1]], edge: edge.name });
      node = edge.destination;
    }
    console.log(
      JSON.stringify({
        path,
        marker,
        detachedTable: strings[nodes[target + 1]],
        shallowBytes: nodes[target + nf.indexOf('self_size')],
        throughSegmentHeads: chain.some(({ edge }) => edge === 'segmentHeads'),
        strongPath: chain,
      }),
    );
  }
}
