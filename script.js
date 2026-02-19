let sheets = {};
let currentSheet = "Sheet1";
let historyStack = [];
let redoStack = [];
let activeCell = { row: null, col: null }; // Track active cell for deletion

/* =========================
   Initialize
========================= */
function init() {
    loadFromStorage();
    renderTabs();
    renderTable();
    loadTheme();
    setupKeyboardShortcuts();
}

/* =========================
   Undo/Redo
========================= */
function saveState() {
    historyStack.push(JSON.stringify(sheets));
    redoStack = [];
}

function undo() {
    if (historyStack.length === 0) return;
    redoStack.push(JSON.stringify(sheets));
    sheets = JSON.parse(historyStack.pop());
    renderTabs();
    renderTable();
    saveToStorage();
}

function redo() {
    if (redoStack.length === 0) return;
    historyStack.push(JSON.stringify(sheets));
    sheets = JSON.parse(redoStack.pop());
    renderTabs();
    renderTable();
    saveToStorage();
}

function setupKeyboardShortcuts() {
    document.addEventListener("keydown", e => {
        if (e.ctrlKey && e.key === "z") { e.preventDefault(); undo(); }
        if (e.ctrlKey && e.key === "y") { e.preventDefault(); redo(); }
    });
}

/* =========================
   LocalStorage
========================= */
function saveToStorage() {
    localStorage.setItem("excelData", JSON.stringify(sheets));
}

function loadFromStorage() {
    const saved = localStorage.getItem("excelData");
    if (saved) {
        sheets = JSON.parse(saved);
        currentSheet = Object.keys(sheets)[0];
    } else {
        sheets["Sheet1"] = [["Column1", "Column2", "Column3"]];
    }
}

/* =========================
   SHEET TABS + RENAME
========================= */
function renderTabs() {
    const tabs = document.getElementById("sheetTabs");
    tabs.innerHTML = "";

    Object.keys(sheets).forEach(sheetName => {
        const tab = document.createElement("div");
        tab.className = "sheet-tab" + (sheetName === currentSheet ? " active" : "");
        tab.innerText = sheetName;

        tab.onclick = () => {
            currentSheet = sheetName;
            renderTabs();
            renderTable();
        };

        tab.ondblclick = e => {
            e.stopPropagation();
            renameSheet(sheetName);
        };

        tabs.appendChild(tab);
    });
}

function renameSheet(oldName) {
    const newName = prompt("Rename sheet:", oldName);
    if (!newName || newName === oldName) return;
    if (sheets[newName]) return alert("Sheet name already exists.");

    saveState();
    sheets[newName] = sheets[oldName];
    delete sheets[oldName];

    currentSheet = newName;
    renderTabs();
    saveToStorage();
}

/* =========================
   TABLE + COLUMN RENAME + EDITABLE CELLS
========================= */
function renderTable() {
    const table = document.getElementById("excelTable");
    table.innerHTML = "";

    sheets[currentSheet].forEach((row, rowIndex) => {
        const tr = document.createElement("tr");

        row.forEach((cell, colIndex) => {
            const cellElement = document.createElement(rowIndex === 0 ? "th" : "td");
            cellElement.innerText = cell || "";

            if (rowIndex === 0) {
                // Header cell
                cellElement.ondblclick = () => renameColumn(colIndex);
            } else {
                // Editable cell
                cellElement.contentEditable = true;
                cellElement.oninput = e => {
                    saveState();
                    sheets[currentSheet][rowIndex][colIndex] = e.target.innerText;
                    saveToStorage();
                };

                // Track active cell for delete row/column
                cellElement.onfocus = () => {
                    activeCell = { row: rowIndex, col: colIndex };
                };

                // Enter key moves to next cell
                cellElement.onkeydown = e => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        const nextCell = cellElement.nextElementSibling;
                        if (nextCell) nextCell.focus();
                    }
                };
            }

            tr.appendChild(cellElement);
        });

        table.appendChild(tr);
    });

    makeColumnsResizable();
}

function renameColumn(colIndex) {
    const oldName = sheets[currentSheet][0][colIndex];
    const newName = prompt("Rename column:", oldName);
    if (!newName || newName === oldName) return;

    saveState();
    sheets[currentSheet][0][colIndex] = newName;
    renderTable();
    saveToStorage();
}

/* =========================
   COLUMN RESIZE
========================= */
function makeColumnsResizable() {
    const table = document.getElementById("excelTable");
    const ths = table.querySelectorAll("th");

    ths.forEach((th, index) => {
        const resizer = document.createElement("div");
        resizer.style.width = "5px";
        resizer.style.cursor = "col-resize";
        resizer.style.position = "absolute";
        resizer.style.top = 0;
        resizer.style.right = 0;
        resizer.style.bottom = 0;

        th.style.position = "relative";
        th.appendChild(resizer);

        let startX, startWidth;

        resizer.addEventListener("mousedown", e => {
            startX = e.pageX;
            startWidth = th.offsetWidth;
            document.addEventListener("mousemove", resizeColumn);
            document.addEventListener("mouseup", stopResize);
        });

        function resizeColumn(e) {
            const newWidth = startWidth + (e.pageX - startX);
            th.style.width = newWidth + "px";
            table.querySelectorAll("tr").forEach(row => {
                if (row.children[index]) row.children[index].style.width = newWidth + "px";
            });
        }

        function stopResize() {
            document.removeEventListener("mousemove", resizeColumn);
            document.removeEventListener("mouseup", stopResize);
        }
    });
}

/* =========================
   ADD ROW / COLUMN
========================= */
function addRow() {
    saveState();
    const cols = sheets[currentSheet][0].length;
    sheets[currentSheet].push(new Array(cols).fill(""));
    renderTable();
    saveToStorage();
}

function addColumn() {
    saveState();
    const newColIndex = sheets[currentSheet][0].length;
    const newColName = "Column" + (newColIndex + 1);
    sheets[currentSheet][0].push(newColName);
    for (let i = 1; i < sheets[currentSheet].length; i++) {
        sheets[currentSheet][i].push("");
    }
    renderTable();
    saveToStorage();
}

/* =========================
   DELETE ACTIVE ROW / COLUMN
========================= */
function deleteActiveRow() {
    if (!activeCell || activeCell.row === null || activeCell.row === 0) {
        return alert("Select a valid row to delete (not header).");
    }
    if (confirm("Delete this row?")) {
        saveState();
        sheets[currentSheet].splice(activeCell.row, 1);
        activeCell.row = null;
        renderTable();
        saveToStorage();
    }
}

function deleteActiveColumn() {
    if (!activeCell || activeCell.col === null) {
        return alert("Select a valid column to delete.");
    }
    if (confirm("Delete this column?")) {
        saveState();
        sheets[currentSheet].forEach(row => row.splice(activeCell.col, 1));
        activeCell.col = null;
        renderTable();
        saveToStorage();
    }
}

/* =========================
   SHEET MANAGEMENT
========================= */
function addSheet() {
    const name = prompt("Sheet name?");
    if (!name || sheets[name]) return;
    saveState();
    sheets[name] = [["Column1", "Column2", "Column3"]];
    currentSheet = name;
    renderTabs();
    renderTable();
    saveToStorage();
}

function deleteSheet() {
    if (Object.keys(sheets).length <= 1) return alert("Cannot delete last sheet.");
    saveState();
    delete sheets[currentSheet];
    currentSheet = Object.keys(sheets)[0];
    renderTabs();
    renderTable();
    saveToStorage();
}

/* =========================
   EXCEL EXPORT / IMPORT
========================= */
function exportExcel() {
    const wb = XLSX.utils.book_new();
    Object.keys(sheets).forEach(name => {
        const ws = XLSX.utils.aoa_to_sheet(sheets[name]);
        XLSX.utils.book_append_sheet(wb, ws, name);
    });
    XLSX.writeFile(wb, "ExcelWorkspace.xlsx");
}

document.getElementById("excelFile").addEventListener("change", function(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        saveState();
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        sheets = {};
        workbook.SheetNames.forEach(name => {
            sheets[name] = XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1 });
        });

        currentSheet = workbook.SheetNames[0];
        renderTabs();
        renderTable();
        saveToStorage();
    };
    reader.readAsArrayBuffer(file);
});

/* =========================
   THEME TOGGLE
========================= */
function toggleTheme() {
    document.body.classList.toggle("light");
    localStorage.setItem("theme",
        document.body.classList.contains("light") ? "light" : "dark");
}

function loadTheme() {
    const theme = localStorage.getItem("theme");
    if (theme === "light") document.body.classList.add("light");
}

init();