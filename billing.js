document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    // ==========================================
    // 1. SUPABASE CONNECTION
    // ==========================================

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("Supabase connection not found.");
        alert("Database connection failed. Check supabase-client.js.");
        return;
    }

    // ==========================================
    // 2. HTML ELEMENTS
    // ==========================================

    const el = {
        totalInvoices: document.getElementById("totalInvoices"),
        totalBilled: document.getElementById("totalBilled"),
        totalPayments: document.getElementById("totalPayments"),
        outstandingBalance: document.getElementById("outstandingBalance"),

        openInvoiceForm: document.getElementById("openInvoiceForm"),
        closeInvoiceForm: document.getElementById("closeInvoiceForm"),
        invoiceFormSection: document.getElementById("invoiceFormSection"),
        invoiceForm: document.getElementById("invoiceForm"),
        invoiceFormTitle: document.getElementById("invoiceFormTitle"),

        invoiceRecordId: document.getElementById("invoiceRecordId"),
        invoicePatient: document.getElementById("invoicePatient"),
        invoiceNumber: document.getElementById("invoiceNumber"),
        invoiceDate: document.getElementById("invoiceDate"),
        invoiceDueDate: document.getElementById("invoiceDueDate"),
        invoiceDiscount: document.getElementById("invoiceDiscount"),
        invoiceTax: document.getElementById("invoiceTax"),
        invoiceNotes: document.getElementById("invoiceNotes"),

        addInvoiceItem: document.getElementById("addInvoiceItem"),
        invoiceItemsBody: document.getElementById("invoiceItemsBody"),
        invoiceSubtotal: document.getElementById("invoiceSubtotal"),
        invoiceDiscountDisplay: document.getElementById("invoiceDiscountDisplay"),
        invoiceTaxDisplay: document.getElementById("invoiceTaxDisplay"),
        invoiceGrandTotal: document.getElementById("invoiceGrandTotal"),

        saveInvoice: document.getElementById("saveInvoice"),
        resetInvoice: document.getElementById("resetInvoice"),

        openPaymentForm: document.getElementById("openPaymentForm"),
        closePaymentForm: document.getElementById("closePaymentForm"),
        paymentFormSection: document.getElementById("paymentFormSection"),
        paymentForm: document.getElementById("paymentForm"),
        paymentInvoice: document.getElementById("paymentInvoice"),
        paymentAmount: document.getElementById("paymentAmount"),
        paymentMethod: document.getElementById("paymentMethod"),
        paymentReference: document.getElementById("paymentReference"),
        paymentNotes: document.getElementById("paymentNotes"),
        savePayment: document.getElementById("savePayment"),

        billingSearch: document.getElementById("billingSearch"),
        billingStatusFilter: document.getElementById("billingStatusFilter"),
        billingTableBody: document.getElementById("billingTableBody")
    };

    // ==========================================
    // 3. CHECK REQUIRED HTML ELEMENTS
    // ==========================================

    const required = [
        "openInvoiceForm",
        "closeInvoiceForm",
        "invoiceFormSection",
        "invoiceForm",
        "invoiceRecordId",
        "invoicePatient",
        "invoiceNumber",
        "invoiceDate",
        "invoiceDiscount",
        "invoiceTax",
        "addInvoiceItem",
        "invoiceItemsBody",
        "saveInvoice",
        "openPaymentForm",
        "closePaymentForm",
        "paymentFormSection",
        "paymentForm",
        "paymentInvoice",
        "paymentAmount",
        "paymentMethod",
        "savePayment",
        "billingTableBody"
    ];

    for (const name of required) {
        if (!el[name]) {
            console.error("Missing HTML element:", name);
            alert("Billing HTML is missing: " + name);
            return;
        }
    }

    // ==========================================
    // 4. DATA ARRAYS
    // ==========================================

    let patients = [];
    let invoices = [];
    let payments = [];
    let invoiceItems = [];

    // ==========================================
    // 5. HELPER FUNCTIONS
    // ==========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function money(value) {
        const amount = Number(value) || 0;

        return "UGX " + amount.toLocaleString("en-UG", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        });
    }

    function formatDate(value) {
        if (!value) return "Not recorded";

        const date = new Date(value + "T00:00:00");

        return Number.isNaN(date.getTime())
            ? "Not recorded"
            : date.toLocaleDateString();
    }

    function getPatient(patientId) {
        return patients.find(
            patient => String(patient.id) === String(patientId)
        );
    }

    function getInvoice(invoiceId) {
        return invoices.find(
            invoice => String(invoice.id) === String(invoiceId)
        );
    }

    function statusClass(status) {
        const classes = {
            "Unpaid": "warning",
            "Partially Paid": "info",
            "Paid": "success",
            "Cancelled": "danger"
        };

        return classes[status] || "secondary";
    }

    function showSection(section) {
        section.style.display = "block";

        section.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function hideSection(section) {
        section.style.display = "none";
    }

    // ==========================================
    // 6. CALCULATE INVOICE TOTALS
    // ==========================================

    function calculateInvoiceTotals() {
        const subtotal = invoiceItems.reduce((sum, item) => {
            return sum + (item.quantity * item.unit_price);
        }, 0);

        const discount = Math.max(
            0,
            Number(el.invoiceDiscount.value) || 0
        );

        const tax = Math.max(
            0,
            Number(el.invoiceTax.value) || 0
        );

        const total = Math.max(
            0,
            subtotal - discount + tax
        );

        el.invoiceSubtotal.textContent = money(subtotal);
        el.invoiceDiscountDisplay.textContent = money(discount);
        el.invoiceTaxDisplay.textContent = money(tax);
        el.invoiceGrandTotal.textContent = money(total);

        return {
            subtotal,
            discount,
            tax,
            total
        };
    }

    // ==========================================
    // 7. DISPLAY INVOICE ITEMS
    // ==========================================

    function renderInvoiceItems() {
        if (!invoiceItems.length) {
            el.invoiceItemsBody.innerHTML = `
                <tr>
                    <td colspan="5">No invoice items added.</td>
                </tr>
            `;

            calculateInvoiceTotals();
            return;
        }

        el.invoiceItemsBody.innerHTML = invoiceItems.map(
            (item, index) => {
                const total = item.quantity * item.unit_price;

                return `
                    <tr>
                        <td>
                            <input
                                type="text"
                                class="item-name"
                                data-index="${index}"
                                value="${escapeHTML(item.item_name)}"
                                placeholder="Service or item"
                                required>
                        </td>

                        <td>
                            <input
                                type="number"
                                class="item-quantity"
                                data-index="${index}"
                                value="${item.quantity}"
                                min="1"
                                step="1"
                                required>
                        </td>

                        <td>
                            <input
                                type="number"
                                class="item-price"
                                data-index="${index}"
                                value="${item.unit_price}"
                                min="0"
                                step="0.01"
                                required>
                        </td>

                        <td>${money(total)}</td>

                        <td>
                            <button
                                type="button"
                                class="btn remove-invoice-item"
                                data-index="${index}">
                                Remove
                            </button>
                        </td>
                    </tr>
                `;
            }
        ).join("");

        calculateInvoiceTotals();
    }

    // ==========================================
    // 8. ADD INVOICE ITEM
    // ==========================================

    el.addInvoiceItem.addEventListener("click", () => {
        invoiceItems.push({
            item_name: "",
            quantity: 1,
            unit_price: 0
        });

        renderInvoiceItems();
    });

    // ==========================================
    // 9. UPDATE INVOICE ITEM INPUTS
    // ==========================================

    el.invoiceItemsBody.addEventListener("input", event => {
        const index = Number(event.target.dataset.index);

        if (!Number.isInteger(index) || !invoiceItems[index]) {
            return;
        }

        if (event.target.classList.contains("item-name")) {
            invoiceItems[index].item_name = event.target.value;
        }

        if (event.target.classList.contains("item-quantity")) {
            invoiceItems[index].quantity = Math.max(
                1,
                Number(event.target.value) || 1
            );
        }

        if (event.target.classList.contains("item-price")) {
            invoiceItems[index].unit_price = Math.max(
                0,
                Number(event.target.value) || 0
            );
        }

        calculateInvoiceTotals();
    });

    // ==========================================
    // 10. REMOVE INVOICE ITEM
    // ==========================================

    el.invoiceItemsBody.addEventListener("click", event => {
        const button = event.target.closest(".remove-invoice-item");

        if (!button) return;

        const index = Number(button.dataset.index);

        if (!Number.isInteger(index)) return;

        invoiceItems.splice(index, 1);

        renderInvoiceItems();
    });

    // ==========================================
    // 11. RECALCULATE DISCOUNT AND TAX
    // ==========================================

    el.invoiceDiscount.addEventListener(
        "input",
        calculateInvoiceTotals
    );

    el.invoiceTax.addEventListener(
        "input",
        calculateInvoiceTotals
    );

    // ==========================================
    // END OF PART 1
    // PART 2 CONTINUES BELOW
    // ==========================================
    // 12. LOAD PATIENTS
    // ==========================================

    async function loadPatients() {
        const { data, error } = await supabase
            .from("patients")
            .select("id, full_name, patient_number")
            .order("full_name", { ascending: true });

        if (error) throw error;

        patients = data || [];

        el.invoicePatient.innerHTML = `
            <option value="">Select Patient</option>

            ${patients.map(patient => `
                <option value="${escapeHTML(patient.id)}">
                    ${escapeHTML(patient.full_name)}
                    (${escapeHTML(patient.patient_number || "No number")})
                </option>
            `).join("")}
        `;
    }

    // ==========================================
    // 13. LOAD PAYMENTS
    // ==========================================

    async function loadPayments() {
        const { data, error } = await supabase
            .from("billing_payments")
            .select("*")
            .order("payment_date", { ascending: false });

        if (error) throw error;

        payments = data || [];
    }

    // ==========================================
    // 14. LOAD INVOICES
    // ==========================================

    async function loadInvoices() {
        const { data, error } = await supabase
            .from("billing_invoices")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        invoices = data || [];

        await loadPayments();

        updateStatistics();
        renderInvoices();
        updatePaymentInvoiceOptions();
    }

    // ==========================================
    // 15. UPDATE STATISTICS
    // ==========================================

    function updateStatistics() {
        const activeInvoices = invoices.filter(
            invoice => invoice.status !== "Cancelled"
        );

        const totalBilled = activeInvoices.reduce(
            (sum, invoice) =>
                sum + Number(invoice.total_amount || 0),
            0
        );

        const totalPayments = payments
            .filter(payment =>
                activeInvoices.some(
                    invoice => invoice.id === payment.invoice_id
                )
            )
            .reduce(
                (sum, payment) =>
                    sum + Number(payment.amount || 0),
                0
            );

        const outstanding = activeInvoices.reduce(
            (sum, invoice) => {
                const balance =
                    Number(invoice.total_amount || 0) -
                    Number(invoice.amount_paid || 0);

                return sum + Math.max(0, balance);
            },
            0
        );

        el.totalInvoices.textContent = activeInvoices.length;
        el.totalBilled.textContent = money(totalBilled);
        el.totalPayments.textContent = money(totalPayments);
        el.outstandingBalance.textContent = money(outstanding);
    }

    // ==========================================
    // 16. DISPLAY INVOICES
    // ==========================================

    function renderInvoices() {
        const search = (el.billingSearch?.value || "")
            .toLowerCase()
            .trim();

        const selectedStatus =
            el.billingStatusFilter?.value || "";

        const filtered = invoices.filter(invoice => {
            const patient = getPatient(invoice.patient_id);

            const patientName = String(
                patient?.full_name || ""
            ).toLowerCase();

            const invoiceNumber = String(
                invoice.invoice_number || ""
            ).toLowerCase();

            return (
                (
                    patientName.includes(search) ||
                    invoiceNumber.includes(search)
                ) &&
                (
                    !selectedStatus ||
                    invoice.status === selectedStatus
                )
            );
        });

        if (!filtered.length) {
            el.billingTableBody.innerHTML = `
                <tr>
                    <td colspan="8">No invoices found.</td>
                </tr>
            `;
            return;
        }

        el.billingTableBody.innerHTML = filtered.map(invoice => {
            const patient = getPatient(invoice.patient_id);

            const total = Number(invoice.total_amount || 0);
            const paid = Number(invoice.amount_paid || 0);
            const balance = Math.max(0, total - paid);

            return `
                <tr>
                    <td>${escapeHTML(invoice.invoice_number)}</td>

                    <td>
                        ${escapeHTML(
                            patient?.full_name || "Unknown Patient"
                        )}
                    </td>

                    <td>
                        ${escapeHTML(formatDate(invoice.invoice_date))}
                    </td>

                    <td>${money(total)}</td>
                    <td>${money(paid)}</td>
                    <td>${money(balance)}</td>

                    <td>
                        <span class="tag ${statusClass(invoice.status)}">
                            ${escapeHTML(invoice.status)}
                        </span>
                    </td>

                    <td>
                        <button
                            type="button"
                            class="btn view-invoice"
                            data-id="${escapeHTML(invoice.id)}">
                            View
                        </button>

                        ${
                            invoice.status !== "Paid" &&
                            invoice.status !== "Cancelled"
                            ? `
                                <button
                                    type="button"
                                    class="btn btn-primary pay-invoice"
                                    data-id="${escapeHTML(invoice.id)}">
                                    Pay
                                </button>
                            `
                            : ""
                        }
                    </td>
                </tr>
            `;
        }).join("");
    }

    // ==========================================
    // 17. RESET INVOICE FORM
    // ==========================================

    function resetInvoiceForm() {
        el.invoiceForm.reset();

        el.invoiceRecordId.value = "";

        invoiceItems = [];

        const today = new Date().toISOString().split("T")[0];

        el.invoiceDate.value = today;
        el.invoiceDiscount.value = "0";
        el.invoiceTax.value = "0";

        el.invoiceNumber.value = "INV-" + Date.now();

        el.invoiceFormTitle.textContent = "Create New Invoice";

        el.saveInvoice.disabled = false;
        el.saveInvoice.textContent = "Save Invoice";

        renderInvoiceItems();
    }

    // ==========================================
    // 18. OPEN AND CLOSE INVOICE FORM
    // ==========================================

    el.openInvoiceForm.addEventListener("click", () => {
        resetInvoiceForm();

        hideSection(el.paymentFormSection);
        showSection(el.invoiceFormSection);
    });

    el.closeInvoiceForm.addEventListener("click", () => {
        hideSection(el.invoiceFormSection);
        resetInvoiceForm();
    });

    el.resetInvoice.addEventListener("click", () => {
        setTimeout(resetInvoiceForm, 0);
    });

    // ==========================================
    // 19. UPDATE PAYMENT INVOICE OPTIONS
    // ==========================================

    function updatePaymentInvoiceOptions() {
        const payable = invoices.filter(invoice =>
            invoice.status !== "Paid" &&
            invoice.status !== "Cancelled"
        );

        el.paymentInvoice.innerHTML = `
            <option value="">Select Invoice</option>

            ${payable.map(invoice => {
                const patient = getPatient(invoice.patient_id);

                const balance = Math.max(
                    0,
                    Number(invoice.total_amount || 0) -
                    Number(invoice.amount_paid || 0)
                );

                return `
                    <option value="${escapeHTML(invoice.id)}">
                        ${escapeHTML(invoice.invoice_number)}
                        - ${escapeHTML(
                            patient?.full_name || "Unknown"
                        )}
                        - Balance: ${escapeHTML(money(balance))}
                    </option>
                `;
            }).join("")}
        `;
    }

    // ==========================================
    // 20. OPEN AND CLOSE PAYMENT FORM
    // ==========================================

    el.openPaymentForm.addEventListener("click", () => {
        el.paymentForm.reset();

        hideSection(el.invoiceFormSection);
        showSection(el.paymentFormSection);
    });

    el.closePaymentForm.addEventListener("click", () => {
        hideSection(el.paymentFormSection);
        el.paymentForm.reset();
    });

    // ==========================================
    // END OF PART 2
    // PART 3 CONTINUES BELOW
    // ==========================================
