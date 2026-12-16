"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type FormEvent,
} from "react";
import { Plus, RefreshCw, X } from "lucide-react";

import {
  createEmployee,
  listEmployees,
  setEmployeeActive,
  updateEmployee,
  type EmployeeDto,
} from "@/lib/api/employees";

import {
  EMPTY_EMPLOYEE_FORM,
  ROLE_FILTERS,
  buildCreatePayload,
  buildUpdatePayload,
  employeesReducer,
  formFromEmployee,
  hasFieldErrors,
  initialEmployeesState,
  roleOptionsFor,
  toApiError,
  toEmployeeRows,
  validateEmployeeForm,
} from "./model";
import type { EmployeeForm, EmployeeRoleFilter } from "./types";

const LOAD_ERROR = "Impossible de charger les employés de l'agence.";
const CREATE_ERROR = "La création de l'employé a échoué.";
const UPDATE_ERROR = "La modification de l'employé a échoué.";
const TOGGLE_ERROR = "La mise à jour du statut de l'employé a échoué.";
const VALIDATION_ERROR = "Veuillez corriger les champs indiqués.";
const CREATE_SUCCESS = "Employé créé avec succès.";
const UPDATE_SUCCESS = "Employé modifié avec succès.";
const ACTIVATE_SUCCESS = "Employé activé.";
const DEACTIVATE_SUCCESS = "Employé désactivé.";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm text-[#142D56] outline-none transition placeholder:text-[#9AA3B2] focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/20 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500";

const primaryButtonClass =
  "rounded-full bg-[#B58A3D] px-5 py-2 text-xs font-medium text-white transition hover:bg-[#9D742D] disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClass =
  "rounded-full border border-gray-300 px-4 py-2 text-xs text-[#142D56] transition hover:bg-[#F7F2E8] disabled:cursor-not-allowed disabled:opacity-60";

const pillButtonClass =
  "h-[29px] rounded-full border border-[#B58A3D] px-3 text-[9px] text-[#142D56] transition hover:bg-[#F7F2E8] disabled:cursor-not-allowed disabled:opacity-50";

export default function EmployeesClient({
  currentUserId,
}: {
  currentUserId: string;
}) {
  const [state, dispatch] = useReducer(
    employeesReducer,
    initialEmployeesState,
  );
  const [filter, setFilter] = useState<EmployeeRoleFilter>("all");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<EmployeeDto | null>(null);
  const [form, setForm] = useState<EmployeeForm>(EMPTY_EMPLOYEE_FORM);

  const loadEmployees = useCallback(async () => {
    dispatch({ type: "load/start" });

    try {
      const data = await listEmployees();
      dispatch({ type: "load/success", employees: data.employees });
    } catch (error) {
      dispatch({
        type: "load/error",
        message: toApiError(error, LOAD_ERROR).message,
      });
    }
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const rows = useMemo(
    () => toEmployeeRows(state.employees, currentUserId, filter),
    [state.employees, currentUserId, filter],
  );

  function fieldError(name: string): string | null {
    return state.fieldErrors[name]?.[0] ?? null;
  }

  function setField<K extends keyof EmployeeForm>(
    key: K,
    value: EmployeeForm[K],
  ): void {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function openAddModal(): void {
    setEditing(null);
    setForm(EMPTY_EMPLOYEE_FORM);
    setShowModal(true);
  }

  function openEditModal(employee: EmployeeDto): void {
    setEditing(employee);
    setForm(formFromEmployee(employee));
    setShowModal(true);
  }

  function closeModal(): void {
    if (state.submitting) return;
    setShowModal(false);
    setEditing(null);
    // Efface immédiatement tout mot de passe saisi.
    setForm(EMPTY_EMPLOYEE_FORM);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    if (state.submitting) return;

    const mode = editing ? "edit" : "create";
    const fields = validateEmployeeForm(form, mode);

    if (hasFieldErrors(fields)) {
      dispatch({
        type: "submit/error",
        message: VALIDATION_ERROR,
        fields,
      });
      return;
    }

    dispatch({ type: "submit/start" });

    try {
      if (editing) {
        const updated = await updateEmployee(
          editing.id,
          buildUpdatePayload(form),
        );
        dispatch({
          type: "submit/success",
          employee: updated,
          notice: UPDATE_SUCCESS,
        });
      } else {
        const created = await createEmployee(buildCreatePayload(form));
        dispatch({
          type: "submit/success",
          employee: created,
          notice: CREATE_SUCCESS,
        });
      }

      // Ferme la modale et jette le mot de passe saisi.
      setShowModal(false);
      setEditing(null);
      setForm(EMPTY_EMPLOYEE_FORM);

      if (!editing) {
        // Recharge l'annuaire réel depuis le backend après la création.
        await loadEmployees();
      }
    } catch (error) {
      const apiError = toApiError(
        error,
        editing ? UPDATE_ERROR : CREATE_ERROR,
      );
      dispatch({
        type: "submit/error",
        message: apiError.message,
        fields: apiError.fields,
      });
    }
  }

  async function toggleStatus(employee: EmployeeDto): Promise<void> {
    if (state.pendingToggleId !== null) return;

    const nextActive = !employee.isActive;
    dispatch({ type: "toggle/start", id: employee.id });

    try {
      const updated = await setEmployeeActive(employee.id, nextActive);
      dispatch({
        type: "toggle/success",
        employee: updated,
        notice: updated.isActive ? ACTIVATE_SUCCESS : DEACTIVATE_SUCCESS,
      });
    } catch (error) {
      dispatch({
        type: "toggle/error",
        message: toApiError(error, TOGGLE_ERROR).message,
      });
    }
  }

  const modalFieldClass = (name: string) =>
    `${inputClass} ${fieldError(name) ? "border-red-400" : ""}`;

  return (
    <div className="min-h-[calc(100vh-82px)] bg-[#F7F7ED]">
      {/* Titre et ajout */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-[22px] leading-tight font-bold text-[#142D56]">
            Gestion des employés
          </h1>

          <p className="mt-1 text-[10px] text-[#66748A]">
            Créez et gérez les comptes de vos managers et agents
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex h-[29px] items-center justify-center gap-1 self-start rounded-full bg-[#B58A3D] px-4 text-[9px] font-medium text-white transition hover:bg-[#9D742D]"
        >
          <Plus size={12} aria-hidden="true" />
          Ajouter un employé
        </button>
      </div>

      {/* Notifications */}

      {state.notice && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800"
        >
          <span>{state.notice}</span>

          <button
            type="button"
            onClick={() => dispatch({ type: "notice/clear" })}
            aria-label="Fermer la notification"
            className="text-green-700"
          >
            <X size={12} aria-hidden="true" />
          </button>
        </div>
      )}

      {state.actionError && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <span>{state.actionError}</span>

          <button
            type="button"
            onClick={() => dispatch({ type: "action-error/clear" })}
            aria-label="Fermer le message d'erreur"
            className="text-red-700"
          >
            <X size={12} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Filtres */}

      <div className="mt-4 flex items-center gap-1.5">
        {ROLE_FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            aria-pressed={filter === item.value}
            className={`h-[29px] min-w-[44px] rounded-full border px-4 text-[9px] transition ${
              filter === item.value
                ? "border-[#142D56] bg-[#142D56] text-white"
                : "border-[#B58A3D] bg-white text-[#142D56] hover:bg-[#F7F2E8]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tableau des employés */}

      <div className="mt-4 rounded-xl bg-white p-3 shadow-[0_2px_7px_rgba(0,0,0,0.10)]">
        {state.status === "loading" && (
          <p
            role="status"
            className="py-8 text-center text-xs text-[#66748A]"
          >
            Chargement des employés...
          </p>
        )}

        {state.status === "error" && (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 py-8 text-center text-xs text-red-600"
          >
            <p>{state.error ?? LOAD_ERROR}</p>

            <button
              type="button"
              onClick={() => void loadEmployees()}
              className={`${pillButtonClass} flex items-center gap-1`}
            >
              <RefreshCw size={12} aria-hidden="true" />
              Réessayer
            </button>
          </div>
        )}

        {state.status === "ready" && (
          <>
            {state.refreshing && (
              <p role="status" className="sr-only">
                Actualisation des employés...
              </p>
            )}

            {state.error && (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                <span>{state.error}</span>

                <button
                  type="button"
                  onClick={() => void loadEmployees()}
                  className={`${pillButtonClass} flex items-center gap-1`}
                >
                  <RefreshCw size={12} aria-hidden="true" />
                  Réessayer
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr className="h-[23px] bg-[#B58A3D] text-[9px] text-[#142D56]">
                    <th className="rounded-l-md px-1.5 font-medium">Nom</th>
                    <th className="px-1.5 font-medium">E-mail</th>
                    <th className="px-1.5 font-medium">Rôle</th>
                    <th className="px-1.5 font-medium">Statut</th>
                    <th className="rounded-r-md px-1.5 font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row) => {
                    const source = state.employees.find(
                      (employee) => employee.id === row.id,
                    );
                    const toggleBusy = state.pendingToggleId !== null;

                    return (
                      <tr
                        key={row.id}
                        className="h-[45px] border-b border-[#EAE8DF] text-[9px] text-[#142D56]"
                      >
                        <td className="px-1.5">
                          <span className="font-medium">
                            {row.displayName}
                          </span>

                          {row.username && (
                            <span className="block text-[8px] text-[#66748A]">
                              {row.username}
                            </span>
                          )}
                        </td>

                        <td className="px-1.5">{row.email}</td>

                        <td className="px-1.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[8px] ${
                              row.role === "manager"
                                ? "bg-[#142D56] text-white"
                                : "bg-[#F0E5CA] text-[#142D56]"
                            }`}
                          >
                            {row.roleLabel}
                          </span>
                        </td>

                        <td className="px-1.5">{row.statusLabel}</td>

                        <td className="px-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                source && openEditModal(source)
                              }
                              disabled={toggleBusy}
                              className={pillButtonClass}
                            >
                              Modifier
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                source && void toggleStatus(source)
                              }
                              disabled={toggleBusy}
                              aria-busy={state.pendingToggleId === row.id}
                              className={`${pillButtonClass} min-w-[65px] px-2`}
                            >
                              {state.pendingToggleId === row.id
                                ? "Traitement..."
                                : row.isActive
                                  ? "Désactiver"
                                  : "Activer"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-xs text-[#66748A]"
                      >
                        Aucun employé trouvé
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modale d'ajout / modification */}

      {showModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-modal-title"
            className="max-h-[90vh] w-full max-w-[420px] overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2
                id="employee-modal-title"
                className="font-bold text-[#142D56]"
              >
                {editing !== null
                  ? "Modifier un employé"
                  : "Ajouter un employé"}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                disabled={state.submitting}
                aria-label="Fermer"
                className="text-gray-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {state.submitError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {state.submitError}
              </div>
            )}

            <form
              onSubmit={(event) => void handleSubmit(event)}
              className="space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="employee-username"
                  className="mb-1 block text-xs text-gray-600"
                >
                  Nom d&apos;utilisateur
                </label>

                <input
                  id="employee-username"
                  required
                  autoComplete="off"
                  disabled={editing !== null || state.submitting}
                  value={form.username}
                  onChange={(event) =>
                    setField("username", event.target.value)
                  }
                  className={modalFieldClass("username")}
                  placeholder="ex. agent.nom"
                  aria-invalid={fieldError("username") !== null}
                  aria-describedby={
                    fieldError("username")
                      ? "employee-username-error"
                      : undefined
                  }
                />

                {fieldError("username") && (
                  <p
                    id="employee-username-error"
                    className="mt-1 text-[10px] text-red-600"
                  >
                    {fieldError("username")}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="employee-first-name"
                    className="mb-1 block text-xs text-gray-600"
                  >
                    Prénom
                  </label>

                  <input
                    id="employee-first-name"
                    autoComplete="off"
                    disabled={state.submitting}
                    value={form.firstName}
                    onChange={(event) =>
                      setField("firstName", event.target.value)
                    }
                    className={modalFieldClass("first_name")}
                    placeholder="Prénom"
                    aria-invalid={fieldError("first_name") !== null}
                    aria-describedby={
                      fieldError("first_name")
                        ? "employee-first-name-error"
                        : undefined
                    }
                  />

                  {fieldError("first_name") && (
                    <p
                      id="employee-first-name-error"
                      className="mt-1 text-[10px] text-red-600"
                    >
                      {fieldError("first_name")}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="employee-last-name"
                    className="mb-1 block text-xs text-gray-600"
                  >
                    Nom
                  </label>

                  <input
                    id="employee-last-name"
                    autoComplete="off"
                    disabled={state.submitting}
                    value={form.lastName}
                    onChange={(event) =>
                      setField("lastName", event.target.value)
                    }
                    className={modalFieldClass("last_name")}
                    placeholder="Nom"
                    aria-invalid={fieldError("last_name") !== null}
                    aria-describedby={
                      fieldError("last_name")
                        ? "employee-last-name-error"
                        : undefined
                    }
                  />

                  {fieldError("last_name") && (
                    <p
                      id="employee-last-name-error"
                      className="mt-1 text-[10px] text-red-600"
                    >
                      {fieldError("last_name")}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="employee-email"
                  className="mb-1 block text-xs text-gray-600"
                >
                  E-mail
                </label>

                <input
                  id="employee-email"
                  required
                  type="email"
                  autoComplete="off"
                  disabled={state.submitting}
                  value={form.email}
                  onChange={(event) => setField("email", event.target.value)}
                  className={modalFieldClass("email")}
                  placeholder="exemple@email.com"
                  aria-invalid={fieldError("email") !== null}
                  aria-describedby={
                    fieldError("email") ? "employee-email-error" : undefined
                  }
                />

                {fieldError("email") && (
                  <p
                    id="employee-email-error"
                    className="mt-1 text-[10px] text-red-600"
                  >
                    {fieldError("email")}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="employee-role"
                  className="mb-1 block text-xs text-gray-600"
                >
                  Rôle
                </label>

                <select
                  id="employee-role"
                  disabled={state.submitting}
                  value={form.role}
                  onChange={(event) =>
                    setField(
                      "role",
                      event.target.value as EmployeeForm["role"],
                    )
                  }
                  className={`${modalFieldClass("role")} bg-white`}
                  aria-invalid={fieldError("role") !== null}
                  aria-describedby={
                    fieldError("role") ? "employee-role-error" : undefined
                  }
                >
                  {roleOptionsFor(form).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                {fieldError("role") && (
                  <p
                    id="employee-role-error"
                    className="mt-1 text-[10px] text-red-600"
                  >
                    {fieldError("role")}
                  </p>
                )}
              </div>

              {editing === null && (
                <div>
                  <label
                    htmlFor="employee-password"
                    className="mb-1 block text-xs text-gray-600"
                  >
                    Mot de passe initial
                  </label>

                  <input
                    id="employee-password"
                    required
                    type="password"
                    autoComplete="new-password"
                    disabled={state.submitting}
                    value={form.password}
                    onChange={(event) =>
                      setField("password", event.target.value)
                    }
                    className={modalFieldClass("password")}
                    placeholder="Mot de passe communiqué à l'employé"
                    aria-invalid={fieldError("password") !== null}
                    aria-describedby={
                      fieldError("password")
                        ? "employee-password-error"
                        : undefined
                    }
                  />

                  {fieldError("password") && (
                    <p
                      id="employee-password-error"
                      className="mt-1 text-[10px] text-red-600"
                    >
                      {fieldError("password")}
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={state.submitting}
                  className={secondaryButtonClass}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={state.submitting}
                  className={primaryButtonClass}
                >
                  {state.submitting ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
