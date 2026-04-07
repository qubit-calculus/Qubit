export function resolveGatewayBindUrl(params) {
    const bind = params.bind ?? "loopback";
    if (bind === "custom") {
        const host = params.customBindHost?.trim();
        if (host) {
            return { url: `${params.scheme}://${host}:${params.port}`, source: "gateway.bind=custom" };
        }
        return { error: "gateway.bind=custom requires gateway.customBindHost." };
    }
    if (bind === "tailnet") {
        const host = params.pickTailnetHost();
        if (host) {
            return { url: `${params.scheme}://${host}:${params.port}`, source: "gateway.bind=tailnet" };
        }
        return { error: "gateway.bind=tailnet set, but no tailnet IP was found." };
    }
    if (bind === "lan") {
        const host = params.pickLanHost();
        if (host) {
            return { url: `${params.scheme}://${host}:${params.port}`, source: "gateway.bind=lan" };
        }
        return { error: "gateway.bind=lan set, but no private LAN IP was found." };
    }
    return null;
}
//# sourceMappingURL=gateway-bind-url.js.map