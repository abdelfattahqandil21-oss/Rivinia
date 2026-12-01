import { readFileSync } from 'node:fs';

for (const path of process.argv.slice(2)) {
  const { snapshot, nodes, edges, strings } = JSON.parse(readFileSync(path, 'utf8'));
  const { node_fields: nf, node_types: nt, edge_fields: ef, edge_types: et } = snapshot.meta;
  const parents = new Map();
  const targets = new Set();
  let edge = 0;
  for (let node = 0; node < nodes.length; node += nf.length) {
    const end = edge + nodes[node + nf.indexOf('edge_count')] * ef.length;
    for (; edge < end; edge += ef.length) {
      const type = et[0][edges[edge]];
      const name =
        type === 'element' || type === 'hidden'
          ? String(edges[edge + 1])
          : strings[edges[edge + 1]];
      const destination = edges[edge + 2];
      if (name === 'rvHardeningOrdinal' || name === 'rvRetiredHeapMarker') targets.add(node);
      if (type === 'weak') continue;
      const references = parents.get(destination) ?? [];
      references.push({ node, name, type });
      parents.set(destination, references);
    }
  }
  for (const target of targets) {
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
        detachedTable: strings[nodes[target + 1]],
        shallowBytes: nodes[target + nf.indexOf('self_size')],
        throughSegmentHeads: chain.some(({ edge }) => edge === 'segmentHeads'),
        strongPath: chain,
      }),
    );
  }
}
