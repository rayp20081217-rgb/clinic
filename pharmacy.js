document.addEventListener("DOMContentLoaded", () => {

const supabase = window.clinicCareSupabase;

if (!supabase) {
    console.error("Supabase client not found.");
    return;
}

// ELEMENTS
const medicineTableBody = document.getElementById("medicineTableBody");
const stockTransactionBody = document.getElementById("stockTransactionBody");
const medicineSearch = document.getElementById("medicineSearch");

const medicineForm = document.getElementById("medicineForm");
const medicineFormSection = document.getElementById("medicineFormSection");
const openMedicineForm = document.getElementById("openMedicineForm");
const closeMedicineForm = document.getElementById("closeMedicineForm");
const saveMedicine = document.getElementById("saveMedicine");

const totalMedicines = document.getElementById("totalMedicines");
const availableStock = document.getElementById("availableStock");
const lowStock = document.getElementById("lowStock");
const expiredMedicines = document.getElementById("expiredMedicines");

let medicines = [];

// GET LOGGED-IN USER
async function getCurrentUser() {
    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    if (!data.user) {
        throw new Error("You must be logged in.");
    }

    return data.user;
}

// OPEN FORM
openMedicineForm.addEventListener("click", () => {
    medicineForm.reset();

    document.getElementById("medicineRecordId").value = "";
    document.getElementById("medicineFormTitle").textContent =
        "Register New Medicine";

    document.getElementById("medicineQuantity").value = 0;
    document.getElementById("reorderLevel").value = 10;
    document.getElementById("unitPrice").value = 0;

    medicineFormSection.hidden = false;

    medicineFormSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});

// CLOSE FORM
closeMedicineForm.addEventListener("click", () => {
    medicineFormSection.hidden = true;
    medicineForm.reset();
});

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
        console.error(error);

        medicineTableBody.innerHTML = `
            <tr>
                <td colspan="7">
                    Unable to load medicines: ${escapeHTML(error.message)}
                </td>
            </tr>
        `;
        return;
    }

    medicines = data || [];

    renderMedicines(medicines);
    updateStatistics(medicines);
}

// RENDER INVENTORY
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

    const today = new Date().toLocaleDateString("en-CA");

    medicineTableBody.innerHTML = list.map(medicine => {

        const expired = medicine.expiry_date &&
            medicine.expiry_date < today;

        const isLow =
            Number(medicine.quantity) <= Number(medicine.reorder_level);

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

                <td>${escapeHTML(medicine.expiry_date || "Not set")}</td>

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

    const today = new Date().toLocaleDateString("en-CA");

    totalMedicines.textContent = list.length;

    availableStock.textContent = list.reduce(
        (total, medicine) =>
            total + Number(medicine.quantity || 0),
        0
    );

    lowStock.textContent = list.filter(
        medicine =>
            Number(medicine.quantity) <= Number(medicine.reorder_level)
    ).length;

    expiredMedicines.textContent = list.filter(
        medicine =>
            medicine.expiry_date && medicine.expiry_date < today
    ).length;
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
            <td>
                ${escapeHTML(
                    transaction.medicines?.medicine_name || "Unknown"
                )}
            </td>

            <td>${escapeHTML(transaction.transaction_type)}</td>

            <td>${Number(transaction.quantity)}</td>

            <td>
                ${new Date(transaction.transaction_date)
                    .toLocaleDateString()}
            </td>
        </tr>
    `).join("");
}

// REGISTER MEDICINE
medicineForm.addEventListener("submit", async event => {

    event.preventDefault();

    saveMedicine.disabled = true;
    saveMedicine.textContent = "Saving...";

    try {

        const user = await getCurrentUser();

        const medicineCode =
            document.getElementById("medicineCode").value.trim();

        const medicineName =
            document.getElementById("medicineName").value.trim();

        const category =
            document.getElementById("medicineCategory").value;

        const quantity =
            Number(document.getElementById("medicineQuantity").value);

        const reorderLevel =
            Number(document.getElementById("reorderLevel").value);

        const unitPrice =
            Number(document.getElementById("unitPrice").value);

        if (!medicineCode || !medicineName || !category) {
            throw new Error("Please complete all required fields.");
        }

        if (
            !Number.isInteger(quantity) ||
            quantity < 0 ||
            !Number.isInteger(reorderLevel) ||
            reorderLevel < 0 ||
            !Number.isFinite(unitPrice) ||
            unitPrice < 0
        ) {
            throw new Error("Please enter valid stock and price values.");
        }

        const medicineData = {
            medicine_code: medicineCode,
            medicine_name: medicineName,
            category: category,

            strength:
                document.getElementById("medicineStrength").value.trim(),

            dosage_form:
                document.getElementById("dosageForm").value.trim(),

            manufacturer:
                document.getElementById("manufacturer").value.trim(),

            quantity: quantity,
            reorder_level: reorderLevel,
            unit_price: unitPrice,

            expiry_date:
                document.getElementById("expiryDate").value || null,

            description:
                document.getElementById("medicineDescription").value.trim(),

            created_by: user.id
        };

        // SAVE MEDICINE
        const { data: savedMedicine, error } = await supabase
            .from("medicines")
            .insert([medicineData])
            .select()
            .single();

        if (error) throw error;

        // RECORD INITIAL STOCK
        if (quantity > 0) {

            const { error: transactionError } = await supabase
                .from("stock_transactions")
                .insert([{
                    medicine_id: savedMedicine.id,
                    transaction_type: "Stock In",
                    quantity: quantity,
                    notes: "Initial medicine registration",
                    performed_by: user.id
                }]);

            if (transactionError) {

                console.error(
                    "Initial stock transaction error:",
                    transactionError
                );

                alert(
                    "Medicine saved, but its initial stock history " +
                    "could not be recorded. Please report this issue."
                );

            } else {
                alert("Medicine registered successfully!");
            }

        } else {
            alert("Medicine registered successfully!");
        }

        medicineForm.reset();
        medicineFormSection.hidden = true;

        await loadMedicines();
        await loadStockTransactions();

    } catch (error) {

        console.error("Medicine registration error:", error);

        alert("Failed to register medicine: " + error.message);

    } finally {

        saveMedicine.disabled = false;
        saveMedicine.textContent = "Save Medicine";

    }

});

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

// ESCAPE HTML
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
