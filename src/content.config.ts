import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const articulos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articulos' }),
  schema: z.object({
    title: z.string(),
    sku: z.string().optional(),
    barcode: z.string().optional(),
    category: z.string(),
    subcategory: z.string().optional(),
    subsubcategory: z.string().optional(),
    brand: z.string().optional(),
    price: z.number().default(0),
    consultarPrecio: z.boolean().default(false),
    offer: z.boolean().default(false),
    novedad: z.boolean().default(false),
    image: z.string().optional(),
    description: z.string(),
    characteristics: z.array(z.string()).default([]),
  }),
});

const categorias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/categorias' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    image: z.string().optional(),
  }),
});

export const collections = { articulos, categorias };