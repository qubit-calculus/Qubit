import { formatCliCommand } from "../cli/command-format.js";
export function buildPairingReply(params) {
    const { channel, idLine, code } = params;
    const approveCommand = formatCliCommand(`qubit pairing approve ${channel} ${code}`);
    return [
        "Qubit: access not configured.",
        "",
        idLine,
        "Pairing code:",
        "```",
        code,
        "```",
        "",
        "Ask the bot owner to approve with:",
        formatCliCommand(`qubit pairing approve ${channel} ${code}`),
        "```",
        approveCommand,
        "```",
    ].join("\n");
}
//# sourceMappingURL=pairing-messages.js.map