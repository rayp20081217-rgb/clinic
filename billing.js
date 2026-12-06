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
    // 3. CHECK REQUIRED ELEMENTS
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
    // 4. DATA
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
    // 6. INVOICE TOTAL CALCULATIONS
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
                    <td colspan="5">
                        No invoice items added.
                    </td>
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
    // 11. RECALCULATE WHEN DISCOUNT OR TAX CHANGES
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
    // PART 1 ENDS HERE
    // PART 2 WILL CONTINUE BELOW
    // ==========================================
