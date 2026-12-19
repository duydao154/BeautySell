import { z } from 'zod'

export const SHOP_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function createShopSchema(t) {
  return z.object({
    name: z.string().trim().min(1, t('validation.blank')).max(100),
    slug: z
      .string()
      .trim()
      .min(1, t('validation.blank'))
      .max(60)
      .regex(SHOP_SLUG_PATTERN, t('shops.slugInvalid')),
    ownerEmail: z.string().trim().min(1, t('validation.blank')).email(t('shops.emailInvalid')),
    whatsappNumber: z.string().trim().max(30).optional(),
    facebookPageUsername: z.string().trim().max(100).optional(),
  })
}

// "Duy's Beauty Shop" → "duys-beauty-shop"
export function slugify(name) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}
