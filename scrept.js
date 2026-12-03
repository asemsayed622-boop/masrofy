// ================= CATEGORY COLORS =================

const categoryColors = {
    Food: "#BB8A52",
    Transport: "#6D9773",
    Bills: "#0C3B2E",
    Entertainment: "#FFBA00",
    Shopping: "#F27D16",
    Other: "#333333"
};


// ================= HELPER FUNCTIONS =================

function $(id) {
    return document.getElementById(id);
}

function money(amount) {
    return "EGP " + amount.toLocaleString("en-GB", {
        maximumFractionDigits: 2
    });
}

function localDate() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


// ================= SAMPLE DATA =================

const currentMonth = localDate().slice(0, 7);

const sampleExpenses = [

    {
        id: 1,
        name: "Groceries",
        amount: 850,
        category: "Food",
        date: currentMonth + "-01"
    },

    {
        id: 2,
        name: "Metro subscription",
        amount: 420,
        category: "Transport",
        date: currentMonth + "-01"
    },

    {
        id: 3,
        name: "Electricity bill",
        amount: 780,
        category: "Bills",
        date: currentMonth + "-01"
    },

    {
        id: 4,
        name: "Cinema",
        amount: 300,
        category: "Entertainment",
        date: currentMonth + "-01"
    }

];


// ================= LOCAL STORAGE =================

let expenses = sampleExpenses;
let budget = 5000;

try {

    const savedExpenses = JSON.parse(
        localStorage.getItem("masrofyExpenses")
    );

    if (Array.isArray(savedExpenses)) {
        expenses = savedExpenses;
    }

    const savedBudget = Number(
        localStorage.getItem("masrofyBudget")
    );

    if (savedBudget > 0) {
        budget = savedBudget;
    }

} catch (error) {

    console.warn("Could not load saved data.", error);

}

function saveData() {

    try {

        localStorage.setItem(
            "masrofyExpenses",
            JSON.stringify(expenses)
        );

        localStorage.setItem(
            "masrofyBudget",
            budget
        );

    } catch (error) {

        console.warn("Could not save data.", error);

    }

}


// ================= INITIAL SETTINGS =================

$("today").textContent = new Date().toLocaleDateString(
    "en-GB",
    {
        day: "numeric",
        month: "long",
        year: "numeric"
    }
);

$("expenseDate").value = localDate();
$("selectedMonth").value = currentMonth;
$("budgetInput").value = budget;


// ================= LOGIN =================

$("loginForm").addEventListener("submit", function (event) {

    event.preventDefault();

    $("loginPage").hidden = true;
    $("app").hidden = false;

    showPage("dashboard");

    updateDashboard();
    renderAllExpenses();
    calculateSavings();

});


// ================= SHOW / HIDE PASSWORD =================

$("showPassword").addEventListener("click", function () {

    const password = $("password");

    if (password.type === "password") {

        password.type = "text";
        this.textContent = "Hide";

    } else {

        password.type = "password";
        this.textContent = "Show";

    }

});


// ================= LOGOUT =================

$("logoutButton").addEventListener("click", function () {

    $("app").hidden = true;
    $("loginPage").hidden = false;

});


// ================= PAGE NAVIGATION =================

const pageTitles = {
    dashboard: "Dashboard",
    expenses: "Expenses",
    calculator: "Savings Calculator"
};

function showPage(pageName) {

    if (!pageTitles[pageName]) {
        return;
    }

    document.querySelectorAll(".page").forEach(page => {

        page.hidden = page.id !== pageName;

    });

    document.querySelectorAll(".nav-button[data-page]").forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.page === pageName
        );

    });

    $("pageTitle").textContent = pageTitles[pageName];

    if (pageName === "dashboard") {
        updateDashboard();
    }

    if (pageName === "expenses") {
        renderAllExpenses();
    }

    if (pageName === "calculator") {
        calculateSavings();
    }

}

document.querySelectorAll("[data-page]").forEach(button => {

    button.addEventListener("click", function () {

        showPage(this.dataset.page);

    });

});


// ================= DARK MODE =================

try {

    if (localStorage.getItem("masrofyTheme") === "dark") {

        document.body.classList.add("dark-mode");

    }

} catch (error) {
    console.warn(error);
}

$("themeButton").addEventListener("click", function () {

    document.body.classList.toggle("dark-mode");

    const isDark = document.body.classList.contains("dark-mode");

    try {

        localStorage.setItem(
            "masrofyTheme",
            isDark ? "dark" : "light"
        );

    } catch (error) {
        console.warn(error);
    }

    updateDashboard();

});


// ================= MONTHLY BUDGET =================

$("budgetInput").addEventListener("input", function () {

    const newBudget = Number(this.value);

    if (newBudget > 0) {

        budget = newBudget;

        saveData();
        updateDashboard();

    }

});

$("selectedMonth").addEventListener("change", updateDashboard);


// ================= ADD EXPENSE =================

$("expenseForm").addEventListener("submit", function (event) {

    event.preventDefault();

    const name = $("expenseName").value.trim();
    const amount = Number($("expenseAmount").value);
    const category = $("expenseCategory").value;
    const date = $("expenseDate").value;

    if (!name || amount <= 0 || !date) {

        alert("Please enter valid expense details.");

        return;

    }

    const newExpense = {
        id: Date.now(),
        name: name,
        amount: amount,
        category: category,
        date: date
    };

    expenses.push(newExpense);

    saveData();

    $("selectedMonth").value = date.slice(0, 7);

    this.reset();

    $("expenseDate").value = localDate();

    updateDashboard();
    renderAllExpenses();

});


// ================= DELETE EXPENSE =================

function deleteExpense(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this expense?"
    );

    if (!confirmed) {
        return;
    }

    expenses = expenses.filter(expense => expense.id !== id);

    saveData();

    updateDashboard();
    renderAllExpenses();

}


// ================= UPDATE DASHBOARD =================

function updateDashboard() {

    const selectedMonth = $("selectedMonth").value;

    const monthlyExpenses = expenses.filter(expense =>

        expense.date.startsWith(selectedMonth)

    );

    const total = monthlyExpenses.reduce(

        (sum, expense) => sum + expense.amount,

        0

    );

    const remaining = budget - total;

    $("totalExpenses").textContent = money(total);

    $("remainingBalance").textContent = money(remaining);

    $("chartTotal").textContent = money(total);

    $("remainingBalance").style.color =
        remaining < 0 ? "var(--danger)" : "var(--text)";


    // Budget progress bar

    const percentage = (total / budget) * 100;

    $("budgetProgress").style.width =
        Math.min(percentage, 100) + "%";


    if (percentage >= 100) {

        $("budgetProgress").style.background = "#C45440";

        $("budgetWarning").textContent =
            percentage > 100
                ? "You have exceeded your budget!"
                : "You have reached your budget!";

    } else if (percentage >= 80) {

        $("budgetProgress").style.background = "#FFBA00";

        $("budgetWarning").textContent =
            "You are close to your budget limit.";

    } else {

        $("budgetProgress").style.background = "#6D9773";

        $("budgetWarning").textContent =
            Math.round(percentage) + "% of budget used";

    }


    // Update chart

    drawChart(monthlyExpenses);


    // Update recent expenses

    const recent = [...monthlyExpenses]

        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)

        .slice(0, 5);

    renderTable(recent, "recentExpenses");

}


// ================= DOUGHNUT CHART =================

function drawChart(expenseList) {

    const canvas = $("expenseChart");
    const ctx = canvas.getContext("2d");

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    const radius = 97;
    const lineWidth = 34;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const totals = {};

    expenseList.forEach(expense => {

        if (!totals[expense.category]) {

            totals[expense.category] = 0;

        }

        totals[expense.category] += expense.amount;

    });

    const total = Object.values(totals).reduce(

        (sum, value) => sum + value,

        0

    );

    let startAngle = -Math.PI / 2;

    $("chartLegend").innerHTML = "";


    // Empty chart

    if (total === 0) {

        ctx.beginPath();

        ctx.arc(
            centerX,
            centerY,
            radius,
            0,
            Math.PI * 2
        );

        ctx.strokeStyle = getComputedStyle(
            document.body
        ).getPropertyValue("--border").trim();

        ctx.lineWidth = lineWidth;

        ctx.stroke();

        $("chartLegend").textContent = "No expenses yet.";

        return;

    }


    // Draw categories

    Object.entries(totals).forEach(([category, amount]) => {

        const sliceAngle = (amount / total) * Math.PI * 2;

        const color = categoryColors[category] || "#333333";

        ctx.beginPath();

        ctx.arc(
            centerX,
            centerY,
            radius,
            startAngle,
            startAngle + sliceAngle
        );

        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = color;

        ctx.stroke();

        startAngle += sliceAngle;


        // Chart legend

        const legendItem = document.createElement("div");

        legendItem.className = "legend-item";

        legendItem.innerHTML = `
            <span class="legend-color"
                  style="background: ${color}">
            </span>

            <span>${escapeHTML(category)}</span>

            <strong>${money(amount)}</strong>
        `;

        $("chartLegend").appendChild(legendItem);

    });

}


// ================= RENDER EXPENSE TABLE =================

function renderTable(expenseList, tableId) {

    const tableBody = $(tableId);

    tableBody.innerHTML = "";

    if (expenseList.length === 0) {

        tableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    No expenses found.
                </td>
            </tr>
        `;

        return;

    }

    expenseList.forEach(expense => {

        const row = document.createElement("tr");

        row.innerHTML = `

            <td>
                ${escapeHTML(expense.name)}
            </td>

            <td>
                <span class="category-badge">
                    ${escapeHTML(expense.category)}
                </span>
            </td>

            <td>
                ${escapeHTML(expense.date)}
            </td>

            <td>
                <strong>${money(expense.amount)}</strong>
            </td>

            <td>
                <button
                    class="delete-button"
                    aria-label="Delete expense">
                    ×
                </button>
            </td>

        `;

        row.querySelector(".delete-button")
            .addEventListener("click", function () {

                deleteExpense(expense.id);

            });

        tableBody.appendChild(row);

    });

}


// ================= SEARCH AND FILTER =================

function getFilteredExpenses() {

    const search = $("searchExpense").value.toLowerCase();

    const category = $("categoryFilter").value;

    return expenses.filter(expense => {

        const matchesSearch =
            expense.name.toLowerCase().includes(search);

        const matchesCategory =
            category === "All" || expense.category === category;

        return matchesSearch && matchesCategory;

    }).sort((a, b) =>

        b.date.localeCompare(a.date) || b.id - a.id

    );

}

function renderAllExpenses() {

    renderTable(
        getFilteredExpenses(),
        "allExpenses"
    );

}

$("searchExpense").addEventListener(
    "input",
    renderAllExpenses
);

$("categoryFilter").addEventListener(
    "change",
    renderAllExpenses
);


// ================= CSV EXPORT =================

function csvCell(value) {

    let text = String(value);

    // Prevent text from being interpreted as a formula.
    if (/^[=+\-@\t\r]/.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';

}

$("exportButton").addEventListener("click", function () {

    const rows = [

        ["Expense", "Category", "Date", "Amount"],

        ...getFilteredExpenses().map(expense => [

            expense.name,
            expense.category,
            expense.date,
            expense.amount

        ])

    ];

    const csv = rows.map(row =>

        row.map(csvCell).join(",")

    ).join("\n");

    const file = new Blob(
        ["\uFEFF", csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(file);

    const link = document.createElement("a");

    link.href = url;

    link.download = "Masrofy-expenses.csv";

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

});


// ================= SAVINGS CALCULATOR =================

function calculateSavings() {

    const goal = Number($("savingGoal").value);

    const months = Number($("savingMonths").value);

    if (goal <= 0 || months <= 0 || !Number.isInteger(months)) {

        $("monthlySaving").textContent = "EGP 0";
        $("weeklySaving").textContent = "EGP 0";
        $("dailySaving").textContent = "EGP 0";

        $("savingMessage").textContent =
            "Please enter a valid goal and whole number of months.";

        return;

    }

    const monthly = goal / months;

    const weekly = monthly * 12 / 52;

    const daily = monthly * 12 / 365;

    $("monthlySaving").textContent =
        money(Math.ceil(monthly));

    $("weeklySaving").textContent =
        money(Math.ceil(weekly));

    $("dailySaving").textContent =
        money(Math.ceil(daily));

    $("savingMessage").textContent =

        "Save approximately " +
        money(Math.ceil(monthly)) +
        " every month to reach your goal of " +
        money(goal) +
        " in " +
        months +
        " months.";

}

$("calculateButton").addEventListener(
    "click",
    calculateSavings
);

$("savingGoal").addEventListener(
    "input",
    calculateSavings
);

$("savingMonths").addEventListener(
    "input",
    calculateSavings
);


// ================= START APPLICATION =================

updateDashboard();

renderAllExpenses();

calculateSavings();