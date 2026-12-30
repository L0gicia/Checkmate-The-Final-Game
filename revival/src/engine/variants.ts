/** Only variants backed by the pinned browser engine are allowed across UCI. */
export const ENGINE_VARIANTS = ['chess', 'checkmate-high-ground'] as const;
export type EngineVariant = typeof ENGINE_VARIANTS[number];

export function isEngineVariant(value: string): value is EngineVariant {
  return ENGINE_VARIANTS.some((variant) => variant === value);
}
