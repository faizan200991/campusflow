# CampusFlow — Design System

## Identity

Modern, premium, enterprise-grade. Neutral surfaces with a **restrained emerald**
brand accent and a **deep charcoal/forest-toned** ERP sidebar. No excessive gradients,
glassmorphism, decorative charts or repeated explanatory copy.

## Tokens (`tailwind.config.js`)

### Color
- `brand` (emerald scale 50–950): primary accent. Primary buttons use `brand-700/800`;
  the interface itself stays neutral — green is an accent, not a theme.
- `sidebar` (charcoal-green scale): `sidebar-900` background, `sidebar-700` hover/active.
- Standard slate scale for text, borders and surfaces.

### Typography
- Inter → system stack, applied globally via `font-sans`.
- ERP page titles: `text-xl font-semibold tracking-tight`. Body: `text-sm`.
- Sidebar section headings: `text-[11px] font-semibold uppercase tracking-wider text-slate-400`.

### Elevation
- `shadow-card` (subtle 1–3px) for cards/tables; `shadow-card-hover` for interactive cards.
- Borders: `border-slate-200`; sidebar borders `border-sidebar-700`.

## Components (`src/components/ui/`)

| Component | Purpose |
|---|---|
| `Button` | variants: primary / secondary / outline / ghost / destructive; sizes sm–lg; `loading` state |
| `Card` (+ Header/Title/Description/Content/Footer), `Section` | content containers |
| `Input`, `Textarea`, `Select`, `Label`, `FieldError` | forms; `aria-invalid` styling hook for React Hook Form + Zod |
| `Dialog` | accessible modal: Escape, backdrop click, focus, aria-modal |
| `StatusBadge` | semantic tones: neutral / success / warning / danger / info — status colors carry operational meaning only |
| `DataTable` | clean enterprise table with built-in empty state; TanStack Table layering comes in Phase 05 |
| `Loading`, `PageLoading` | spinner + loading states |
| `ErrorState`, `EmptyState` | error with retry action; dashed empty container |

Shared app components: `Logo`, `Breadcrumbs`, `PageHeader`, `OrganizationSwitcher`,
`UserMenu`, `PlaceholderPage` (honest "under construction" pages).

## Layouts

- **PublicLayout** — sticky mobile-first header, footer, max-width 6xl.
- **AdminLayout** — fixed `w-64` sidebar (desktop) with grouped nav
  (Workspace / Operations / Intelligence), org switcher, storefront link;
  responsive top bar with breadcrumbs + user menu; full sidebar stack collapses
  below `lg` breakpoint.

## Accessibility

- Visible focus rings (`:focus-visible` ring-brand-600) globally.
- Semantic landmarks (`header`, `nav` with aria-label, `main`, `footer`), `aria-current`
  for breadcrumbs, `scope="col"` table headers, `role="alert"` field errors.
- Status color pairs chosen for contrast (e.g. emerald-800 on emerald-50).

## Layout Rules

- No horizontal page overflow; tables scroll inside their container.
- Responsive: single-column mobile, multi-column `sm:`/`lg:` upward.
- Every list view ships with empty, loading and error states.
