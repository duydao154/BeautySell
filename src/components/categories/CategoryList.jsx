import { useI18n } from '@/i18n/useI18n'

export default function CategoryList({ categories, deletingId, onDelete }) {
  const { t } = useI18n()

  return (
    <ul className="mt-6 divide-y divide-[var(--color-border)] rounded-[var(--radius-sm)] border border-[var(--color-border)]">
      {categories.map((category) => (
        <li key={category.id} className="flex items-center justify-between gap-4 px-4 py-1 sm:py-3">
          <span className="font-medium">{category.name}</span>
          <button
            type="button"
            onClick={() => onDelete(category)}
            disabled={deletingId === category.id}
            className="text-danger-btn row-action text-sm"
          >
            {deletingId === category.id ? t('common.deleting') : t('common.delete')}
          </button>
        </li>
      ))}
    </ul>
  )
}
