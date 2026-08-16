import React from "react";
import { Loader2, Trash2, Search } from "lucide-react";
import { FaFileDownload, FaFileImport } from "react-icons/fa";

export const inputClass =
  "h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60";

export const inputSmClass =
  "h-8 w-full max-w-[88px] rounded-lg border border-slate-200 bg-white px-2 text-center text-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100";

export function StockOperationShell({ children, embedded = false, wide = false }) {
  if (embedded) {
    return (
      <div className={`w-full space-y-5 ${wide ? "" : "max-w-5xl"}`}>{children}</div>
    );
  }

  return (
    <div
      className={`mx-auto min-h-screen w-full p-4 ${
        wide ? "max-w-6xl bg-slate-50" : "max-w-md bg-slate-50"
      }`}
    >
      {children}
    </div>
  );
}

export function StockCard({ children, className = "", padding = true }) {
  return (
    <div
      className={`rounded-xl border border-slate-200/80 bg-white shadow-sm ${
        padding ? "p-4 md:p-5" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function StockSectionLabel({ children }) {
  return (
    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
      {children}
    </p>
  );
}

export function StockField({ label, children, className = "" }) {
  return (
    <div className={className}>
      {label && (
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </label>
      )}
      {children}
    </div>
  );
}

export function StockInput({ label, className = "", ...props }) {
  return (
    <StockField label={label}>
      <input className={`${inputClass} ${className}`} {...props} />
    </StockField>
  );
}

export function StockSelect({ label, className = "", children, ...props }) {
  return (
    <StockField label={label}>
      <select className={`${inputClass} ${className}`} {...props}>
        {children}
      </select>
    </StockField>
  );
}

export function StockFormRow({ children, cols = 2, className = "" }) {
  const gridClass =
    cols === 3 ? "md:grid-cols-3" : cols === 1 ? "grid-cols-1" : "md:grid-cols-2";
  return <div className={`grid gap-4 ${gridClass} ${className}`}>{children}</div>;
}

export function StockImportToolbar({
  onDownloadTemplate,
  onFileChange,
  onBulkImport,
  importLoading,
  importFile,
  bulkLabel = "Add To Cart",
  disabled = false,
  importInputId = "import-file",
}) {
  return (
    <StockCard>
      <StockSectionLabel>Bulk import</StockSectionLabel>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onDownloadTemplate}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <FaFileDownload className="shrink-0 text-indigo-600" />
          Template
        </button>
        <input
          id={importInputId}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={onFileChange}
          className="hidden"
        />
        <label
          htmlFor={importInputId}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800 shadow-sm transition hover:bg-emerald-100"
        >
          <FaFileImport className="shrink-0" />
          Import file
        </label>
        <button
          type="button"
          onClick={onBulkImport}
          disabled={disabled || importLoading || !importFile}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {importLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            bulkLabel
          )}
        </button>
      </div>
    </StockCard>
  );
}

export function StockProductSearch({
  search,
  onSearchChange,
  searchType,
  onSearchTypeChange,
  onSearch,
  searchResults,
  isLoading,
  onSelectProduct,
  placeholder = "Search product...",
  disabled = false,
  isPromoValid,
}) {
  return (
    <StockCard>
      <StockSectionLabel>Add products</StockSectionLabel>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            onSearchChange(e.target.value);
            onSearch(e.target.value);
          }}
          placeholder={placeholder}
          disabled={disabled}
          className={`${inputClass} pl-10 pr-28`}
        />
        <select
          value={searchType}
          onChange={(e) => onSearchTypeChange(e.target.value)}
          className="absolute right-1 top-1/2 h-8 -translate-y-1/2 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none"
        >
          <option value="name">By Name</option>
          <option value="barcode">By Barcode</option>
        </select>
        {search && (
          <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
            {isLoading ? (
              <li className="flex items-center gap-2 px-4 py-3 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                Searching...
              </li>
            ) : searchResults.length === 0 ? (
              <li className="px-4 py-3 text-sm text-slate-500">No products found</li>
            ) : (
              searchResults.map((p) => (
                <li
                  key={p._id}
                  onClick={() => onSelectProduct(p)}
                  className="cursor-pointer px-4 py-2.5 text-sm text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-900"
                >
                  {p.name}
                  {isPromoValid?.(p) && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                      Promo
                    </span>
                  )}
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </StockCard>
  );
}

export function StockTable({
  columns,
  children,
  emptyMessage = "No items in cart yet. Search and add products above.",
}) {
  const rows = React.Children.toArray(children);
  const hasRows = rows.length > 0;

  return (
    <StockCard padding={false} className="overflow-hidden">
      <div className="border-b border-slate-100 px-4 py-3 md:px-5">
        <StockSectionLabel>Line items</StockSectionLabel>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 ${col.align === "center" ? "text-center" : ""}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {hasRows ? (
              rows
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-sm text-slate-400"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </StockCard>
  );
}

export function StockTableRow({ children }) {
  return <tr className="transition hover:bg-slate-50/60">{children}</tr>;
}

export function StockTableCell({ children, align = "left", className = "" }) {
  const alignClass =
    align === "center" ? "text-center" : align === "right" ? "text-right" : "text-left";
  return (
    <td className={`px-4 py-3 text-slate-700 ${alignClass} ${className}`}>{children}</td>
  );
}

export function StockNumberInput({ className = "", ...props }) {
  return <input className={`${inputSmClass} ${className}`} {...props} />;
}

export function StockDeleteButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
      aria-label="Remove item"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

export function StockSubmitBar({
  totalLabel,
  totalValue,
  onSubmit,
  isSubmitting,
  submitLabel = "Submit",
  disabled = false,
}) {
  return (
    <StockCard>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {totalLabel}
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{totalValue}</p>
        </div>
        <button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting || disabled}
          className="inline-flex h-11 min-w-[140px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            submitLabel
          )}
        </button>
      </div>
    </StockCard>
  );
}
