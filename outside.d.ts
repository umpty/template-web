// Data from outside is unknown until it is validated. These overloads are declared after those of
// the library, so the compiler picks them.

interface JSON {
  parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
}

interface Body {
  json(): Promise<unknown>;
}
