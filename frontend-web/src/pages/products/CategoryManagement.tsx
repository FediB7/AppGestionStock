
import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  FolderOpen,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  createCategory,
  deleteCategory,
  getAllCategories,
  updateCategory,
  type Category,
} from "../../services/categoryService";

interface CategoryManagementProps {
  onClose: () => void;
  onCategoriesChanged: () => Promise<void>;
}

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return (
      error.response?.data?.message ||
      "Une erreur est survenue lors de la communication avec le serveur."
    );
  }

  return error instanceof Error
    ? error.message
    : "Une erreur inattendue est survenue.";
}

const inputClassName =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/10";

const labelClassName =
  "mb-1.5 block text-xs font-semibold text-brand";

export default function CategoryManagement({
  onClose,
  onCategoriesChanged,
}: CategoryManagementProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [formError, setFormError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    getAllCategories()
      .then((data) => {
        if (active) {
          setCategories(data);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDescription("");
    setFormError("");
    setFieldError("");
    setFormOpen(false);
  }

  function startCreate() {
    setEditingId(null);
    setName("");
    setDescription("");
    setFormError("");
    setFieldError("");
    setNotice("");
    setFormOpen(true);
  }

  function startEdit(category: Category) {
    setEditingId(category.id);
    setName(category.name);
    setDescription(category.description ?? "");
    setFormError("");
    setFieldError("");
    setNotice("");
    setFormOpen(true);
  }

  async function refreshCategories() {
    const data = await getAllCategories();
    setCategories(data);
    setLoadError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedName = name.trim();
    const normalizedDescription = description.trim();

    if (!normalizedName) {
      setFieldError("Le nom de la catégorie est obligatoire.");
      return;
    }

    if (normalizedName.length > 100) {
      setFieldError("Le nom ne doit pas dépasser 100 caractères.");
      return;
    }

    if (normalizedDescription.length > 500) {
      setFieldError("La description ne doit pas dépasser 500 caractères.");
      return;
    }

    setSaving(true);
    setFormError("");
    setFieldError("");
    setNotice("");

    try {
      const payload = {
        name: normalizedName,
        description: normalizedDescription,
      };

      if (editingId) {
        await updateCategory(editingId, payload);
        setNotice("La catégorie a été modifiée avec succès.");
      } else {
        await createCategory(payload);
        setNotice("La catégorie a été créée avec succès.");
      }

      resetForm();
      await refreshCategories();
      await onCategoriesChanged();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(category: Category) {
    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer la catégorie "${category.name}" ?\n\n` +
        "Cette action est définitive. Une catégorie utilisée par des produits ne pourra pas être supprimée."
    );

    if (!confirmed) return;

    setDeletingId(category.id);
    setFormError("");
    setNotice("");

    try {
      await deleteCategory(category.id);
      await refreshCategories();
      await onCategoriesChanged();

      setNotice(`La catégorie "${category.name}" a été supprimée.`);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="category-management-title"
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="category-management-title"
              className="text-lg font-bold text-brand"
            >
              Gestion des catégories
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Créez, modifiez et gérez les catégories de vos produits.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-brand"
          >
            <X size={20} />
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <p>{formError}</p>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-5 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
          >
            {notice}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-brand">
              Catégories enregistrées
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              {categories.length} catégorie(s)
            </p>
          </div>

          {!formOpen && (
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-secondary"
            >
              <Plus size={15} />
              Ajouter une catégorie
            </button>
          )}
        </div>

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-5 space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
          >
            <h3 className="font-semibold text-brand">
              {editingId ? "Modifier la catégorie" : "Nouvelle catégorie"}
            </h3>

            <div>
              <label className={labelClassName} htmlFor="category-name">
                Nom de la catégorie *
              </label>
              <input
                id="category-name"
                type="text"
                maxLength={100}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setFieldError("");
                  setFormError("");
                }}
                className={inputClassName}
                placeholder="Ex : Informatique"
                aria-invalid={Boolean(fieldError)}
              />

              <div className="mt-1 flex justify-between gap-2">
                {fieldError ? (
                  <p className="text-xs text-red-600">{fieldError}</p>
                ) : (
                  <span />
                )}

                <span className="text-xs text-gray-400">
                  {name.length}/100
                </span>
              </div>
            </div>

            <div>
              <label
                className={labelClassName}
                htmlFor="category-description"
              >
                Description
              </label>
              <textarea
                id="category-description"
                maxLength={500}
                rows={3}
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setFormError("");
                }}
                className={`${inputClassName} resize-y`}
                placeholder="Description facultative de la catégorie"
              />

              <p className="mt-1 text-right text-xs text-gray-400">
                {description.length}/500
              </p>
            </div>

            <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-xs font-medium text-secondary hover:bg-gray-100 disabled:opacity-50"
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-secondary disabled:opacity-50"
              >
                {saving && (
                  <RefreshCw size={14} className="animate-spin" />
                )}
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "Enregistrer les modifications"
                    : "Créer la catégorie"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full min-w-[500px] text-left">
            <thead className="bg-gray-50 text-[10px] text-gray-500">
              <tr>
                <th className="px-4 py-3">CATÉGORIE</th>
                <th className="px-4 py-3">PRODUITS ASSOCIÉS</th>
                <th className="px-4 py-3">ACTIONS</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={3} className="p-8 text-center text-sm text-gray-500">
                    Chargement des catégories...
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={3} className="p-8 text-center">
                    <p className="text-sm text-red-600">{loadError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLoading(true);
                        setLoadError("");
                        void refreshCategories()
                          .catch((error: unknown) => {
                            setLoadError(getErrorMessage(error));
                          })
                          .finally(() => setLoading(false));
                      }}
                      className="mt-3 text-xs font-semibold text-secondary hover:underline"
                    >
                      Réessayer
                    </button>
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={3} className="p-8 text-center">
                    <FolderOpen
                      size={28}
                      className="mx-auto text-gray-400"
                    />
                    <p className="mt-2 text-sm font-medium text-brand">
                      Aucune catégorie enregistrée
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Créez votre première catégorie pour organiser vos produits.
                    </p>
                  </td>
                </tr>
              ) : (
                categories.map((category) => (
                  <tr key={category.id} className="text-xs">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-brand">
                        {category.name}
                      </p>
                      {category.description && (
                        <p className="mt-1 max-w-xs text-gray-500">
                          {category.description}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4 text-brand">
                      {category.productCount}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(category)}
                          title="Modifier la catégorie"
                          className="rounded-md border border-[#DDE3F0] bg-lavender p-2 text-secondary transition hover:bg-[#E3E8F6]"
                        >
                          <Pencil size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDelete(category)}
                          disabled={deletingId === category.id}
                          title="Supprimer la catégorie"
                          className="rounded-md border border-red-100 bg-red-50 p-2 text-red-600 transition hover:bg-red-100 disabled:opacity-50"
                        >
                          {deletingId === category.id ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-xs font-medium text-secondary transition hover:bg-gray-50"
          >
            Fermer
          </button>
        </div>
      </section>
    </div>
  );
}
