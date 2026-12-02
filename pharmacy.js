document.addEventListener("DOMContentLoaded", () => {
const supabase = window.clinicCareSupabase;

if (!supabase) {
    console.error("Supabase client not found.");
    return;
}

const medicineTableBody = document.getElementById("medicineTableBody");
const stockTransactionBody = document.getElementById("stockTransactionBody");
const medicineSearch = document.getElementById("medicineSearch");

const totalMedicines = document.getElementById("totalMedicines");
const availableStock = document.getElementById("availableStock");
const lowStock = document.getElementById("lowStock");
const expiredMedicines = document.getElementById("expiredMedicines");

let medicines = [];

// LOAD MEDICINES
async function loadMedicines() {
    medicineTableBody.innerHTML = `
        <tr><td colspan="7">Loading medicines...</td></tr>
    `;

    const { data, error } = await supabase
        .from("medicines")
        .select("*")
        .order("medicine_name", { ascending: true });

    if (error) {
        console.error("Medicine loading error:", error);
        medicineTableBody.innerHTML = `
            <tr>
                <td colspan="7">Unable to load medicines: ${escapeHTML(error.message)}</td>
            </tr>
        `;
        return;
    }

    medicines = data || [];

    renderMedicines(medicines);
    updateStatistics(medicines);
}

// DISPLAY MEDICINES
function renderMedicines(list) {
    if (!list.length) {
        medicineTableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center;padding:25px;">
                    No medicines registered yet.
                </td>
            </tr>
        `;
        return;
    }

    medicineTableBody.innerHTML = list.map(medicine => {
        const expired = medicine.expiry_date &&
            new Date(medicine.expiry_date + "T00:00:00") < new Date(
                new Date().toDateString()
            );

        const isLow = medicine.quantity <= medicine.reorder_level;

        let status = "In Stock";

        if (expired) {
            status = "Expired";
        } else if (isLow) {
            status = "Low Stock";
        }

        return `
            <tr>
                <td>${escapeHTML(medicine.medicine_code)}</td>

                <td>
                    <strong>${escapeHTML(medicine.medicine_name)}</strong>
                    <br>
                    <small>${escapeHTML(medicine.strength || "")}</small>
                </td>

                <td>${escapeHTML(medicine.category)}</td>

                <td>${Number(medicine.quantity)}</td>

                <td>${Number(medicine.unit_price).toLocaleString()}</td>

                <td>${medicine.expiry_date || "Not set"}</td>

                <td>
                    <span class="tag"
                        style="${
                            expired
                                ? "background:#fdeaea;color:#c0392b;"
                                : isLow
                                    ? "background:#fff4df;color:#a66a00;"
                                    : ""
                        }">
                        ${status}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

// UPDATE STATISTICS
function updateStatistics(list) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    totalMedicines.textContent = list.length;

    availableStock.textContent = list.reduce(
        (total, medicine) => total + Number(medicine.quantity || 0),
        0
    );

    lowStock.textContent = list.filter(
        medicine => Number(medicine.quantity) <= Number(medicine.reorder_level)
    ).length;

    expiredMedicines.textContent = list.filter(medicine => {
        if (!medicine.expiry_date) return false;

        const expiry = new Date(medicine.expiry_date + "T00:00:00");
        return expiry < today;
    }).length;
}

// LOAD STOCK TRANSACTIONS
async function loadStockTransactions() {
    const { data, error } = await supabase
        .from("stock_transactions")
        .select(`
            id,
            transaction_type,
            quantity,
            transaction_date,
            medicines (
                medicine_name
            )
        `)
        .order("transaction_date", { ascending: false })
        .limit(10);

    if (error) {
        console.error("Transaction loading error:", error);

        stockTransactionBody.innerHTML = `
            <tr>
                <td colspan="4">Unable to load stock transactions.</td>
            </tr>
        `;
        return;
    }

    if (!data || data.length === 0) {
        stockTransactionBody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align:center;padding:20px;">
                    No transactions available.
                </td>
            </tr>
        `;
        return;
    }

    stockTransactionBody.innerHTML = data.map(transaction => `
        <tr>
            <td>${escapeHTML(transaction.medicines?.medicine_name || "Unknown")}</td>
            <td>${escapeHTML(transaction.transaction_type)}</td>
            <td>${Number(transaction.quantity)}</td>
            <td>${new Date(transaction.transaction_date).toLocaleDateString()}</td>
        </tr>
    `).join("");
}

// SEARCH MEDICINES
medicineSearch.addEventListener("input", () => {
    const search = medicineSearch.value.trim().toLowerCase();

    const filtered = medicines.filter(medicine =>
        (medicine.medicine_name || "").toLowerCase().includes(search) ||
        (medicine.medicine_code || "").toLowerCase().includes(search) ||
        (medicine.category || "").toLowerCase().includes(search)
    );

    renderMedicines(filtered);
});

// SAFE HTML OUTPUT
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// INITIAL LOAD
loadMedicines();
loadStockTransactions();

});
