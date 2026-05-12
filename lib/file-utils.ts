export interface FileNode {
  name: string;
  path: string; // The full path acting as an ID
  isFolder: boolean;
  children?: FileNode[];
}

export function buildFileTree(paths: string[]): FileNode[] {
  const root: FileNode[] = [];

  for (const path of paths) {
    const parts = path.split('/').filter(Boolean); // Ignore empty segments
    let currentLevel = root;
    let currentPath = '';

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      currentPath += (currentPath === '' ? part : '/' + part);
      const isFolder = i < parts.length - 1;

      let existing = currentLevel.find((node) => node.name === part);

      if (!existing) {
        existing = {
          name: part,
          path: currentPath,
          isFolder,
          ...(isFolder ? { children: [] } : {}),
        };
        currentLevel.push(existing);
      }

      if (isFolder) {
        currentLevel = existing.children!;
      }
    }
  }

  // Sort folders first, then files alphabetically
  const sortTree = (nodes: FileNode[]) => {
    nodes.sort((a, b) => {
      if (a.isFolder === b.isFolder) return a.name.localeCompare(b.name);
      return a.isFolder ? -1 : 1;
    });
    nodes.forEach((node) => {
      if (node.children) sortTree(node.children);
    });
  };

  sortTree(root);
  return root;
}
