export function resolveOutboundMediaLocalRoots(mediaLocalRoots) {
    return mediaLocalRoots && mediaLocalRoots.length > 0 ? mediaLocalRoots : undefined;
}
export function resolveOutboundMediaAccess(params = {}) {
    const localRoots = resolveOutboundMediaLocalRoots(params.mediaAccess?.localRoots ?? params.mediaLocalRoots);
    const readFile = params.mediaAccess?.readFile ?? params.mediaReadFile;
    const workspaceDir = params.mediaAccess?.workspaceDir;
    if (!localRoots && !readFile && !workspaceDir) {
        return undefined;
    }
    return {
        ...(localRoots ? { localRoots } : {}),
        ...(readFile ? { readFile } : {}),
        ...(workspaceDir ? { workspaceDir } : {}),
    };
}
export function buildOutboundMediaLoadOptions(params = {}) {
    const mediaAccess = resolveOutboundMediaAccess(params);
    const workspaceDir = mediaAccess?.workspaceDir ?? params.workspaceDir;
    if (mediaAccess?.readFile) {
        return {
            ...(params.maxBytes !== undefined ? { maxBytes: params.maxBytes } : {}),
            localRoots: "any",
            readFile: mediaAccess.readFile,
            hostReadCapability: true,
            ...(params.optimizeImages !== undefined ? { optimizeImages: params.optimizeImages } : {}),
            ...(workspaceDir ? { workspaceDir } : {}),
        };
    }
    const localRoots = mediaAccess?.localRoots;
    return {
        ...(params.maxBytes !== undefined ? { maxBytes: params.maxBytes } : {}),
        ...(localRoots ? { localRoots } : {}),
        ...(params.optimizeImages !== undefined ? { optimizeImages: params.optimizeImages } : {}),
        ...(workspaceDir ? { workspaceDir } : {}),
    };
}
//# sourceMappingURL=load-options.js.map