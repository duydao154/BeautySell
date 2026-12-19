import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import FormField from '@/components/ui/FormField'
import { fieldClass } from '@/components/ui/fieldClass'
import { createShopSchema, slugify } from '@/schemas/shopSchema'
import { useI18n } from '@/i18n/useI18n'

// Create / edit a shop (superuser). `onSubmit(values)` saves; errors show above the form.
export default function ShopForm({ shop, onSubmit }) {
  const navigate = useNavigate()
  const { t, mapError } = useI18n()
  const [saveError, setSaveError] = useState('')
  const isEditing = Boolean(shop)
  const schema = useMemo(() => createShopSchema(t), [t])

  const {
    register,
    handleSubmit,
    setValue,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: shop?.name ?? '',
      slug: shop?.slug ?? '',
      ownerEmail: shop?.owner_email ?? '',
      whatsappNumber: shop?.whatsapp_number ?? '',
      facebookPageUsername: shop?.facebook_page_username ?? '',
    },
  })

  // New shop: suggest a slug from the name until the slug is typed by hand.
  const nameField = register('name', {
    onChange: (event) => {
      if (!isEditing && !getFieldState('slug').isDirty) {
        setValue('slug', slugify(event.target.value))
      }
    },
  })

  async function submit(values) {
    setSaveError('')
    try {
      await onSubmit(values)
    } catch (error) {
      setSaveError(mapError(error))
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="mx-auto max-w-xl space-y-5" noValidate>
      {saveError && (
        <div role="alert" className="alert-error">
          {saveError}
        </div>
      )}

      <FormField id="shop-name" label={t('common.name')} error={errors.name?.message}>
        <input id="shop-name" className={fieldClass(errors.name)} {...nameField} />
      </FormField>

      <FormField id="shop-slug" label={t('shops.slug')} error={errors.slug?.message}>
        <input id="shop-slug" className={fieldClass(errors.slug)} {...register('slug')} />
        <p className="mt-1 text-xs text-muted">{t('shops.slugHint')}</p>
      </FormField>

      <FormField id="shop-owner" label={t('shops.ownerEmail')} error={errors.ownerEmail?.message}>
        <input
          id="shop-owner"
          type="email"
          autoComplete="off"
          className={fieldClass(errors.ownerEmail)}
          {...register('ownerEmail')}
        />
        <p className="mt-1 text-xs text-muted">{t('shops.ownerHint')}</p>
      </FormField>

      <FormField id="shop-whatsapp" label={t('shops.whatsapp')} error={errors.whatsappNumber?.message}>
        <input
          id="shop-whatsapp"
          inputMode="tel"
          className={fieldClass(errors.whatsappNumber)}
          {...register('whatsappNumber')}
        />
      </FormField>

      <FormField
        id="shop-facebook"
        label={t('shops.facebook')}
        error={errors.facebookPageUsername?.message}
      >
        <input
          id="shop-facebook"
          className={fieldClass(errors.facebookPageUsername)}
          {...register('facebookPageUsername')}
        />
      </FormField>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => navigate('/admin/shops')}
          className="btn btn-outline"
        >
          {t('common.cancel')}
        </button>
        <button type="submit" disabled={isSubmitting} className="btn btn-primary">
          {isSubmitting ? t('common.saving') : isEditing ? t('shops.save') : t('shops.create')}
        </button>
      </div>
    </form>
  )
}
