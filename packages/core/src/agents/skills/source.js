export function resolveSkillSource(skill) {
    const compatSkill = skill;
    const canonical = typeof compatSkill.source === "string" ? compatSkill.source.trim() : "";
    if (canonical) {
        return canonical;
    }
    const legacy = typeof compatSkill.sourceInfo?.source === "string" ? compatSkill.sourceInfo.source.trim() : "";
    return legacy || "unknown";
}
//# sourceMappingURL=source.js.map