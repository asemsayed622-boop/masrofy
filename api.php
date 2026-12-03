<?php

session_start();

header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store");

function respond($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function errorResponse($message, $status = 400) {
    respond(["error" => $message], $status);
}

function validAmount($value) {
    return is_numeric($value)
        && $value >= 0.01
        && $value <= 99999999.99;
}

function validDate($date) {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        return false;
    }

    [$y, $m, $d] = explode("-", $date);

    return checkdate((int)$m, (int)$d, (int)$y);
}

$action = $_GET["action"] ?? "";
$method = $_SERVER["REQUEST_METHOD"];

$_SESSION["csrf"] ??= bin2hex(random_bytes(32));

$data = json_decode(
    file_get_contents("php://input"),
    true
) ?? [];

try {

    // ================= SESSION =================

    if ($action === "session" && $method === "GET") {
        respond([
            "user" => $_SESSION["user_id"] ?? null,
            "csrf" => $_SESSION["csrf"]
        ]);
    }

    if ($method === "POST") {
        $token = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";

        if (!hash_equals($_SESSION["csrf"], $token)) {
            errorResponse("Invalid session. Refresh the page.", 403);
        }
    }

    require_once __DIR__ . "/inc/connection.php";


    // ================= REGISTER =================

    if ($action === "register" && $method === "POST") {

        $name = trim($data["name"] ?? "");
        $email = trim($data["email"] ?? "");
        $password = $data["password"] ?? "";

        if (
            empty($name) ||
            strlen($name) > 100 ||
            !filter_var($email, FILTER_VALIDATE_EMAIL) ||
            strlen($email) > 150 ||
            strlen($password) < 8 ||
            strlen($password) > 72 ||
            strpos($password, "\0") !== false
        ) {
            errorResponse("Enter valid account details.");
        }

        $stmt = $conn->prepare(
            "SELECT id FROM users WHERE email = ?"
        );

        $stmt->bind_param("s", $email);
        $stmt->execute();

        if ($stmt->get_result()->num_rows > 0) {
            errorResponse("Email already registered.");
        }

        $hashedPassword = password_hash(
            $password,
            PASSWORD_DEFAULT
        );

        $stmt = $conn->prepare(
            "INSERT INTO users (name, email, password)
             VALUES (?, ?, ?)"
        );

        $stmt->bind_param(
            "sss",
            $name,
            $email,
            $hashedPassword
        );

        $stmt->execute();

        respond(["message" => "Account created successfully!"]);
    }


    // ================= LOGIN =================

    if ($action === "login" && $method === "POST") {

        $email = trim($data["email"] ?? "");
        $password = $data["password"] ?? "";

        $stmt = $conn->prepare(
            "SELECT id, name, password
             FROM users WHERE email = ?"
        );

        $stmt->bind_param("s", $email);
        $stmt->execute();

        $user = $stmt->get_result()->fetch_assoc();

        if (
            !$user ||
            !password_verify($password, $user["password"])
        ) {
            errorResponse("Incorrect email or password.", 401);
        }

        session_regenerate_id(true);

        $_SESSION["user_id"] = $user["id"];
        $_SESSION["user_name"] = $user["name"];
        $_SESSION["csrf"] = bin2hex(random_bytes(32));

        respond([
            "message" => "Login successful",
            "name" => $user["name"],
            "csrf" => $_SESSION["csrf"]
        ]);
    }


    // ================= LOGOUT =================

    if ($action === "logout" && $method === "POST") {

        $_SESSION = [];

        session_regenerate_id(true);

        $_SESSION["csrf"] = bin2hex(random_bytes(32));

        respond([
            "message" => "Logged out",
            "csrf" => $_SESSION["csrf"]
        ]);
    }


    // ================= AUTHENTICATION CHECK =================

    if (!isset($_SESSION["user_id"])) {
        errorResponse("Please sign in first.", 401);
    }

    $userId = (int) $_SESSION["user_id"];


    // ================= GET DATA =================

    if ($action === "data" && $method === "GET") {

        $stmt = $conn->prepare(
            "SELECT id, name, amount, category,
                    expense_date AS date
             FROM expenses
             WHERE user_id = ?
             ORDER BY expense_date DESC"
        );

        $stmt->bind_param("i", $userId);
        $stmt->execute();

        $expenses = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

        foreach ($expenses as &$expense) {
            $expense["id"] = (int) $expense["id"];
            $expense["amount"] = (float) $expense["amount"];
        }

        unset($expense);

        $stmt = $conn->prepare(
            "SELECT month, amount FROM budgets
             WHERE user_id = ?"
        );

        $stmt->bind_param("i", $userId);
        $stmt->execute();

        $budgets = [];

        foreach ($stmt->get_result()->fetch_all(MYSQLI_ASSOC) as $row) {

            $month = substr($row["month"], 0, 7);

            $budgets[$month] = (float) $row["amount"];
        }

        respond([
            "expenses" => $expenses,
            "budgets" => (object) $budgets
        ]);
    }


    // ================= ADD EXPENSE =================

    if ($action === "add" && $method === "POST") {

        $name = trim($data["name"] ?? "");
        $amount = $data["amount"] ?? 0;
        $category = $data["category"] ?? "";
        $date = $data["date"] ?? "";

        $categories = [
            "Food",
            "Transport",
            "Bills",
            "Entertainment",
            "Shopping",
            "Other"
        ];

        if (
            empty($name) ||
            strlen($name) > 150 ||
            !validAmount($amount) ||
            !in_array($category, $categories, true) ||
            !validDate($date)
        ) {
            errorResponse("Invalid expense details.");
        }

        $amount = round((float) $amount, 2);

        $stmt = $conn->prepare(
            "INSERT INTO expenses
            (user_id, name, amount, category, expense_date)
            VALUES (?, ?, ?, ?, ?)"
        );

        $stmt->bind_param(
            "isdss",
            $userId,
            $name,
            $amount,
            $category,
            $date
        );

        $stmt->execute();

        respond(["message" => "Expense added successfully"]);
    }


    // ================= DELETE EXPENSE =================

    if ($action === "delete" && $method === "POST") {

        $id = (int) ($data["id"] ?? 0);

        $stmt = $conn->prepare(
            "DELETE FROM expenses
             WHERE id = ? AND user_id = ?"
        );

        $stmt->bind_param("ii", $id, $userId);
        $stmt->execute();

        if ($stmt->affected_rows === 0) {
            errorResponse("Expense not found.", 404);
        }

        respond(["message" => "Expense deleted"]);
    }


    // ================= SAVE BUDGET =================

    if ($action === "budget" && $method === "POST") {

        $amount = $data["amount"] ?? 0;
        $month = ($data["month"] ?? "") . "-01";

        if (!validAmount($amount) || !validDate($month)) {
            errorResponse("Invalid budget or month.");
        }

        $amount = round((float) $amount, 2);

        $stmt = $conn->prepare(
            "INSERT INTO budgets (user_id, amount, month)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE amount = VALUES(amount)"
        );

        $stmt->bind_param("ids", $userId, $amount, $month);
        $stmt->execute();

        respond(["message" => "Budget saved"]);
    }

    errorResponse("Invalid action", 404);

} catch (Throwable $e) {

    error_log($e->getMessage());

    errorResponse("Server or database error.", 500);
}