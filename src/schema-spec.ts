// Structural Standard Schema v1 contracts. No runtime imports or consumer dependencies.
type Metadata<I, O> = {
  readonly version: 1
  readonly vendor: string
  readonly types?: { readonly input: I; readonly output: O }
}
export type SchemaIssue = {
  readonly message: string
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[]
}
type Result<T> =
  | { readonly value: T; readonly issues?: undefined }
  | { readonly issues: readonly SchemaIssue[] }
type Options = { readonly libraryOptions?: Record<string, unknown> }
export type Standard<I = unknown, O = I> = {
  readonly '~standard': Metadata<I, O> & {
    readonly validate: (
      value: unknown,
      options?: Options
    ) => Result<O> | Promise<Result<O>>
  }
}
export type InferInput<S extends Standard> = NonNullable<
  S['~standard']['types']
>['input']
export type InferOutput<S extends Standard> = NonNullable<
  S['~standard']['types']
>['output']
export type JsonOptions = Options & { readonly target: string }
type Convert = (options: JsonOptions) => Record<string, unknown>
export type JSONStandard<I = unknown, O = I> = {
  readonly '~standard': Metadata<I, O> & {
    readonly jsonSchema: { input: Convert; output: Convert }
  }
}
