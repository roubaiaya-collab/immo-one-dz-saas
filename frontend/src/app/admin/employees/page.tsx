"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

import { getEmployees } from "@/lib/api/employees";

import type {
  Employee,
  EmployeeForm,
} from "./types";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [filter, setFilter] = useState("Tous");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState<EmployeeForm>({
    name: "",
    email: "",
    role: "Agent",
  });

  // Load employees
  useEffect(() => {
    async function loadEmployees() {
      try {
        const data = await getEmployees();
        setEmployees(data);
      } catch (error) {
        console.error("Erreur de chargement:", error);
      } finally {
        setLoading(false);
      }
    }

    loadEmployees();
  }, []);

  // Filter employees
  const filteredEmployees = employees.filter((employee) => {
    return filter === "Tous" || employee.role === filter;
  });

  // Add employee
  function openAddModal() {
    setEditingId(null);

    setForm({
      name: "",
      email: "",
      role: "Agent",
    });

    setShowModal(true);
  }

  // Edit employee
  function openEditModal(employee: Employee) {
    setEditingId(employee.id);

    setForm({
      name: employee.name,
      email: employee.email,
      role: employee.role,
    });

    setShowModal(true);
  }

  // Submit form
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (editingId !== null) {
      setEmployees((prev) =>
        prev.map((employee) =>
          employee.id === editingId
            ? { ...employee, ...form }
            : employee
        )
      );
    } else {
      setEmployees((prev) => [
        ...prev,
        {
          id: Date.now(),
          ...form,
          status: "Actif",
        },
      ]);
    }

    setShowModal(false);
  }

  // Activate / Deactivate employee
  function toggleStatus(id: number) {
    setEmployees((prev) =>
      prev.map((employee) =>
        employee.id === id
          ? {
              ...employee,
              status:
                employee.status === "Actif"
                  ? "Inactif"
                  : "Actif",
            }
          : employee
      )
    );
  }

  return (
    <div className="min-h-[calc(100vh-82px)] bg-[#F7F7ED]">

      {/* Title and Add button */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">

        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#142D56]">
            Gestion des employés
          </h1>

          <p className="mt-1 text-[10px] text-[#66748A]">
            Créez et gérez les comptes de vos managers et agents
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex h-[29px] items-center justify-center gap-1 self-start rounded-full bg-[#B58A3D] px-4 text-[9px] font-medium text-white transition hover:bg-[#9D742D]"
        >
          <Plus size={12} />
          Ajouter un employé
        </button>

      </div>

      {/* Filters */}

      <div className="mt-4 flex items-center gap-1.5">

        {["Tous", "Manager", "Agent"].map((item) => (
          <button
            key={item}
            onClick={() => setFilter(item)}
            className={`h-[29px] min-w-[44px] rounded-full border px-4 text-[9px] transition ${
              filter === item
                ? "border-[#142D56] bg-[#142D56] text-white"
                : "border-[#B58A3D] bg-white text-[#142D56] hover:bg-[#F7F2E8]"
            }`}
          >
            {item === "Manager"
              ? "Managers"
              : item === "Agent"
                ? "Agents"
                : "Tous"}
          </button>
        ))}

      </div>

      {/* Employees table */}

      <div className="mt-4 rounded-xl bg-white p-3 shadow-[0_2px_7px_rgba(0,0,0,0.10)]">

        <div className="overflow-x-auto">

          <table className="w-full min-w-[560px] border-collapse text-left">

            <thead>
              <tr className="h-[23px] bg-[#B58A3D] text-[9px] text-[#142D56]">

                <th className="rounded-l-md px-1.5 font-medium">
                  Nom
                </th>

                <th className="px-1.5 font-medium">
                  E-mail
                </th>

                <th className="px-1.5 font-medium">
                  Rôle
                </th>

                <th className="px-1.5 font-medium">
                  Statut
                </th>

                <th className="rounded-r-md px-1.5 font-medium">
                  Actions
                </th>

              </tr>
            </thead>

            <tbody>

              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : (
                <>
                  {filteredEmployees.map((employee) => (

                    <tr
                      key={employee.id}
                      className="h-[45px] border-b border-[#EAE8DF] text-[9px] text-[#142D56]"
                    >

                      <td className="px-1.5">
                        {employee.name}
                      </td>

                      <td className="px-1.5">
                        {employee.email}
                      </td>

                      <td className="px-1.5">

                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[8px] ${
                            employee.role === "Manager"
                              ? "bg-[#142D56] text-white"
                              : "bg-[#F0E5CA] text-[#142D56]"
                          }`}
                        >
                          {employee.role}
                        </span>

                      </td>

                      <td className="px-1.5">
                        {employee.status}
                      </td>

                      <td className="px-1.5">

                        <div className="flex items-center gap-1.5">

                          <button
                            onClick={() => openEditModal(employee)}
                            className="h-[29px] min-w-[57px] rounded-full border border-[#B58A3D] px-3 text-[9px] text-[#142D56] hover:bg-[#F7F2E8]"
                          >
                            Modifier
                          </button>

                          <button
                            onClick={() => toggleStatus(employee.id)}
                            className="h-[29px] min-w-[65px] rounded-full border border-[#B58A3D] px-2 text-[9px] text-[#142D56] hover:bg-[#F7F2E8]"
                          >
                            {employee.status === "Actif"
                              ? "Désactiver"
                              : "Activer"}
                          </button>

                        </div>

                      </td>

                    </tr>

                  ))}

                  {filteredEmployees.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-xs text-gray-500"
                      >
                        Aucun employé trouvé
                      </td>
                    </tr>
                  )}
                </>
              )}

            </tbody>

          </table>

        </div>

      </div>

      {/* Add / Edit modal */}

      {showModal && (

        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">

          <div className="w-full max-w-[400px] rounded-xl bg-white p-6 shadow-xl">

            <div className="mb-5 flex items-center justify-between">

              <h2 className="font-bold text-[#142D56]">
                {editingId !== null
                  ? "Modifier un employé"
                  : "Ajouter un employé"}
              </h2>

              <button
                onClick={() => setShowModal(false)}
                className="text-xl text-gray-500"
              >
                ×
              </button>

            </div>

            <form onSubmit={handleSubmit} className="space-y-4">

              <div>
                <label className="mb-1 block text-xs text-gray-600">
                  Nom
                </label>

                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  className="w-full rounded-lg border border-gray-200 p-2.5 text-sm outline-none focus:border-[#B58A3D]"
                  placeholder="Nom et prénom"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-gray-600">
                  E-mail
                </label>

                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  className="w-full rounded-lg border border-gray-200 p-2.5 text-sm outline-none focus:border-[#B58A3D]"
                  placeholder="exemple@email.com"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-gray-600">
                  Rôle
                </label>

                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      role: e.target.value as "Manager" | "Agent",
                    })
                  }
                  className="w-full rounded-lg border border-gray-200 bg-white p-2.5 text-sm outline-none focus:border-[#B58A3D]"
                >
                  <option value="Manager">Manager</option>
                  <option value="Agent">Agent</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3">

                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-full border border-gray-300 px-4 py-2 text-xs text-gray-600"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="rounded-full bg-[#B58A3D] px-5 py-2 text-xs text-white"
                >
                  Enregistrer
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}
