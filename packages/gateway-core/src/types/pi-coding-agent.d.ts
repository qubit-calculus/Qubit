import "@qubit/qubit-dev";

declare module "@qubit/qubit-dev" {
  interface Skill {
    // qubit relies on the source identifier returned by pi skill loaders.
    source: string;
  }
}
