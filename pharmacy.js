document.addEventListener("DOMContentLoaded", () => {

// ==========================================
// 1. SUPABASE CONNECTION
// ==========================================

const supabase = window.clinicCareSupabase;

if (!supabase) {
    console.error("ClinicCare: Supabase client not found.");
    alert("Database connection failed. Please refresh the page.");
    return;
}


// ==========================================
// 2. HTML ELEMENTS
// ==========================================

const medicineForm = document.getElementById("medicineForm");
const medicineFormSection = document.getElementById("medicineFormSection");

const stockForm = document.getElementById("stockForm");
const stockFormSection = document.getElementById("stockFormSection");

const openMedicineForm = document.getElementById("openMedicineForm");
const closeMedicineForm = document.getElementById("closeMedicineForm");

const openStockForm = document.getElementById("openStockForm");
const closeStockForm = document.getElementById("closeStockForm");

const medicineTableBody = document.getElementById("medicineTableBody");
const stockTransactionBody = document.getElementById("stockTransactionBody");

const medicineSearch = document.getElementById("medicineSearch");

const stockMedicine = document.getElementById("stockMedicine");

const saveMedicine = document.getElementById("saveMedicine");
const saveStock = document.getElementById("saveStock");

const totalMedicines = document.getElementById("totalMedicines");
const availableStock = document.getElementById("availableStock");
const lowStock = document.getElementById("lowStock");
const expiredMedicines = document.getElementById("expiredMedicines");


// CHECK REQUIRED ELEMENTS

const requiredElements = [
    medicineForm,
    medicineFormSection,
    stockForm,
    stockFormSection,
    openMedicineForm,
    closeMedicineForm,
    openStockForm,
    closeStockForm,
    medicineTableBody,
    stockTransactionBody,
    medicineSearch,
    stockMedicine,
    saveMedicine,
    saveStock
];

if (requiredElements.some(element => !element)) {
    console.error("ClinicCare: One or more Pharmacy HTML elements are missing.");
    return;
}


// ==========================================
// 3. APPLICATION DATA
// ==========================================

let medicines = [];


// ==========================================
// 4. HELPER FUNCTIONS
// ==========================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);

}


function getToday() {

    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;

}


function isExpired(medicine) {

    return Boolean(
        medicine.expiry_date &&
        medicine.expiry_date < getToday()
    );

}


async function getCurrentUser() {

    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    if (!data.user) {
        throw new Error("Your session has expired. Please log in again.");
    }

    return data.user;

}


function formatPrice(price) {

    return "UGX " + Number(price || 0).toLocaleString("en-UG");

}


// ==========================================
// 5. OPEN AND CLOSE MEDICINE FORM
// ==========================================

openMedicineForm.addEventListener("click", () => {

    medicineForm.reset();

    document.getElementById("medicineRecordId").value = "";

    document.getElementById("medicineFormTitle").textContent =
        "Register New Medicine";

    document.getElementById("medicineQuantity").value = 0;
    document.getElementById("reorderLevel").value = 10;
    document.getElementById("unitPrice").value = 0;

    medicineFormSection.hidden = false;
    stockFormSection.hidden = true;

    medicineFormSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

});


closeMedicineForm.addEventListener("click", () => {

    medicineFormSection.hidden = true;
    medicineForm.reset();

});


// ==========================================
// 6. LOAD MEDICINES
// ==========================================

async function loadMedicines() {

    medicineTableBody.innerHTML = `
        <tr>
            <td colspan="7" style="text-align:center;">
                Loading medicines...
            </td>
        </tr>
    `;

    const { data, error } = await supabase
        .from("medicines")
        .select("*")
        .order("medicine_name", { ascending: true });

    if (error) {

        console.error("Medicine loading error:", error);

        medicineTableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center;">
                    Unable to load medicines:
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;

        return false;

    }

    medicines = data || [];

    renderMedicines(medicines);

    updateStatistics(medicines);

    populateStockMedicineOptions();

    return true;

}


// ==========================================
// 7. DISPLAY MEDICINES
// ==========================================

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

        const expired = isExpired(medicine);

        const isLow =
            Number(medicine.quantity) <=
            Number(medicine.reorder_level);

        let status = "In Stock";

        let statusStyle = "";

        if (expired) {

            status = "Expired";

            statusStyle =
                "background:#fdeaea;color:#c0392b;";

        } else if (isLow) {

            status = "Low Stock";

            statusStyle =
                "background:#fff4df;color:#a66a00;";

        }

        return `

            <tr>

                <td>
                    ${escapeHTML(medicine.medicine_code)}
                </td>

                <td>
                    <strong>
                        ${escapeHTML(medicine.medicine_name)}
                    </strong>

                    <br>

                    <small>
                        ${escapeHTML(medicine.strength || "")}
                    </small>
                </td>

                <td>
                    ${escapeHTML(medicine.category)}
                </td>

                <td>
                    ${Number(medicine.quantity)}
                </td>

                <td>
                    ${formatPrice(medicine.unit_price)}
                </td>

                <td>
                    ${escapeHTML(medicine.expiry_date || "Not set")}
                </td>

                <td>

                    <span class="tag"
                          style="${statusStyle}">

                        ${status}

                    </span>

                </td>

            </tr>

        `;

    }).join("");

}


// ==========================================
// 8. UPDATE PHARMACY STATISTICS
// ==========================================

function updateStatistics(list) {

    totalMedicines.textContent = list.length;

    // Exclude expired medicines from available stock.

    const activeMedicines = list.filter(
        medicine => !isExpired(medicine)
    );

    availableStock.textContent = activeMedicines.reduce(
        (total, medicine) =>
            total + Number(medicine.quantity || 0),
        0
    );


    lowStock.textContent = activeMedicines.filter(
        medicine =>
            Number(medicine.quantity) <=
            Number(medicine.reorder_level)
    ).length;


    expiredMedicines.textContent = list.filter(
        medicine => isExpired(medicine)
    ).length;

}


// ==========================================
// 9. POPULATE STOCK MEDICINE DROPDOWN
// ==========================================

function populateStockMedicineOptions() {

    const availableMedicines = medicines.filter(
        medicine => !isExpired(medicine)
    );

    stockMedicine.innerHTML = `
        <option value="">Select medicine</option>

        ${availableMedicines.map(medicine => `

            <option value="${escapeHTML(medicine.id)}">

                ${escapeHTML(medicine.medicine_name)}
                — Stock: ${Number(medicine.quantity)}

            </option>

        `).join("")}
    `;

}


// ==========================================
// 10. MEDICINE REGISTRATION
// ==========================================

medicineForm.addEventListener("submit", async event => {

    event.preventDefault();

    saveMedicine.disabled = true;
    saveMedicine.textContent = "Saving...";

    let medicineCreated = false;

    try {

        const user = await getCurrentUser();


        const medicineCode =
            document.getElementById("medicineCode").value.trim();

        const medicineName =
            document.getElementById("medicineName").value.trim();

        const category =
            document.getElementById("medicineCategory").value;

        const strength =
            document.getElementById("medicineStrength").value.trim();

        const dosageForm =
            document.getElementById("dosageForm").value.trim();

        const manufacturer =
            document.getElementById("manufacturer").value.trim();

        const quantity =
            Number(document.getElementById("medicineQuantity").value);

        const reorderLevel =
            Number(document.getElementById("reorderLevel").value);

        const unitPrice =
            Number(document.getElementById("unitPrice").value);

        const expiryDate =
            document.getElementById("expiryDate").value || null;

        const description =
            document.getElementById("medicineDescription").value.trim();


        // VALIDATION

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

            throw new Error("Please enter valid quantity and price values.");

        }

        if (expiryDate && expiryDate < getToday()) {

            throw new Error("Cannot register a medicine with a past expiry date.");

        }


        // CREATE MEDICINE WITH ZERO STOCK FIRST.
        // INITIAL STOCK WILL BE ADDED THROUGH THE DATABASE FUNCTION.

        const medicineData = {

            medicine_code: medicineCode,
            medicine_name: medicineName,
            category: category,

            strength: strength,
            dosage_form: dosageForm,
            manufacturer: manufacturer,

            quantity: 0,

            reorder_level: reorderLevel,
            unit_price: unitPrice,

            expiry_date: expiryDate,
            description: description,

            created_by: user.id

        };


        const { data: savedMedicine, error } = await supabase
            .from("medicines")
            .insert([medicineData])
            .select()
            .single();

        if (error) throw error;

        medicineCreated = true;


        // RECORD INITIAL STOCK THROUGH THE DATABASE FUNCTION

        if (quantity > 0) {

            const { error: stockError } = await supabase.rpc(
                "manage_pharmacy_stock",
                {
                    p_medicine_id: savedMedicine.id,
                    p_transaction_type: "Stock In",
                    p_quantity: quantity,
                    p_notes: "Initial medicine registration"
                }
            );

            if (stockError) {

                throw new Error(
                    "Medicine was registered, but initial stock could not be added. " +
                    "Please check the inventory before continuing. " +
                    stockError.message
                );

            }

        }


        alert("Medicine registered successfully!");

        medicineForm.reset();

        medicineFormSection.hidden = true;

        await loadMedicines();

        await loadStockTransactions();


    } catch (error) {

        console.error("Medicine registration error:", error);

        if (medicineCreated) {

            alert(
                "Medicine record was created, but another operation failed: " +
                error.message
            );

        } else {

            alert(
                "Failed to register medicine: " +
                error.message
            );

        }

        await loadMedicines();

    } finally {

        saveMedicine.disabled = false;

        saveMedicine.textContent = "Save Medicine";

    }

});


// ==========================================
// 11. OPEN AND CLOSE STOCK FORM
// ==========================================

openStockForm.addEventListener("click", async () => {

    const loaded = await loadMedicines();

    if (!loaded) return;

    stockForm.reset();

    medicineFormSection.hidden = true;

    stockFormSection.hidden = false;

    stockFormSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

});


closeStockForm.addEventListener("click", () => {

    stockFormSection.hidden = true;

    stockForm.reset();

});


// ==========================================
// 12. STOCK IN / STOCK OUT
// ==========================================

stockForm.addEventListener("submit", async event => {

    event.preventDefault();

    saveStock.disabled = true;

    saveStock.textContent = "Processing...";

    try {

        const medicineId = stockMedicine.value;

        const transactionType =
            document.getElementById("stockType").value;

        const quantity =
            Number(document.getElementById("stockQuantity").value);

        const notes =
            document.getElementById("stockNotes").value.trim();


        // VALIDATION

        if (!medicineId || !transactionType) {

            throw new Error("Please select a medicine and transaction type.");

        }

        if (
            !Number.isInteger(quantity) ||
            quantity <= 0
        ) {

            throw new Error("Enter a valid quantity greater than zero.");

        }


        // VERIFY MEDICINE

        const selectedMedicine = medicines.find(
            medicine => medicine.id === medicineId
        );

        if (!selectedMedicine) {

            throw new Error("Selected medicine could not be found.");

        }

        if (isExpired(selectedMedicine)) {

            throw new Error("Expired medicines cannot be adjusted.");

        }

        if (
            transactionType === "Stock Out" &&
            quantity > Number(selectedMedicine.quantity)
        ) {

            throw new Error("Insufficient available stock.");

        }


        // CALL SUPABASE DATABASE FUNCTION

        const { error } = await supabase.rpc(
            "manage_pharmacy_stock",
            {
                p_medicine_id: medicineId,
                p_transaction_type: transactionType,
                p_quantity: quantity,
                p_notes: notes || null
            }
        );

        if (error) throw error;


        alert("Stock transaction recorded successfully!");


        // RESET AND REFRESH

        stockForm.reset();

        stockFormSection.hidden = true;

        await loadMedicines();

        await loadStockTransactions();


    } catch (error) {

        console.error("Stock transaction error:", error);

        alert(
            "Stock transaction failed: " +
            error.message
        );

        await loadMedicines();

    } finally {

        saveStock.disabled = false;

        saveStock.textContent = "Save Transaction";

    }

});


// ==========================================
// 13. LOAD STOCK TRANSACTION HISTORY
// ==========================================

async function loadStockTransactions() {

    stockTransactionBody.innerHTML = `
        <tr>
            <td colspan="4" style="text-align:center;">
                Loading transactions...
            </td>
        </tr>
    `;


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
        .order("transaction_date", {
            ascending: false
        })
        .limit(10);


    if (error) {

        console.error("Transaction loading error:", error);

        stockTransactionBody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align:center;">
                    Unable to load transactions:
                    ${escapeHTML(error.message)}
                </td>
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


    stockTransactionBody.innerHTML = data.map(transaction => {

        const medicineName =
            transaction.medicines?.medicine_name || "Unknown Medicine";

        const transactionDate = new Date(
            transaction.transaction_date
        ).toLocaleString();


        return `

            <tr>

                <td>
                    ${escapeHTML(medicineName)}
                </td>

                <td>

                    <span class="tag">

                        ${escapeHTML(transaction.transaction_type)}

                    </span>

                </td>

                <td>
                    ${Number(transaction.quantity)}
                </td>

                <td>
                    ${escapeHTML(transactionDate)}
                </td>

            </tr>

        `;

    }).join("");

}


// ==========================================
// 14. MEDICINE SEARCH
// ==========================================

medicineSearch.addEventListener("input", () => {

    const search = medicineSearch.value
        .trim()
        .toLowerCase();


    const filteredMedicines = medicines.filter(medicine => {

        return (

            (medicine.medicine_name || "")
                .toLowerCase()
                .includes(search)

            ||

            (medicine.medicine_code || "")
                .toLowerCase()
                .includes(search)

            ||

            (medicine.category || "")
                .toLowerCase()
                .includes(search)

        );

    });


    renderMedicines(filteredMedicines);

});


// ==========================================
// 15. INITIALIZE PHARMACY
// ==========================================

async function initializePharmacy() {

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {

        console.error("No authenticated session.");

        return;

    }

    await loadMedicines();

    await loadStockTransactions();

}


initializePharmacy();

});
