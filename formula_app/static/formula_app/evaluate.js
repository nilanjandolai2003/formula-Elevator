const SAFE_PATTERN = /^[0-9+\-*/(). %ABab\s]*$/;

function evaluateFormula(formula, a, b) {
  if (!formula.trim()) return { value: '—', state: 'empty' };

  const normalized = formula.toUpperCase().trim();

  if (!SAFE_PATTERN.test(normalized)) {
    return { value: 'unsafe!', state: 'error' };
  }

  const expression = normalized
    .replace(/\bA\b/g, String(a))
    .replace(/\bB\b/g, String(b));

  try {
    const result = new Function('"use strict"; return (' + expression + ')')();

    if (typeof result !== 'number' || isNaN(result)) {
      return { value: 'NaN', state: 'error' };
    }
    if (!isFinite(result)) {
      return { value: '∞', state: 'error' };
    }

    const rounded = parseFloat(result.toFixed(10));
    return { value: String(rounded), state: 'ok' };
  } catch (e) {
    return { value: 'Error', state: 'error' };
  }
}

// Save row data to Django DB
function saveToDB(description, value_a, value_b, formula) {
  fetch('/save/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      description: description,
      value_a: value_a,
      value_b: value_b,
      formula: formula
    })
  })
  .then(res => res.json())
  .then(data => console.log('Saved:', data))
  .catch(err => console.error('Save error:', err));
}

let rowCount = 0;

function addRow(descVal = '', aVal = '', bVal = '', formulaVal = '') {
  rowCount++;
  const tbody = document.getElementById('table-body');

  const row = document.createElement('div');
  row.className = 'row';
  row.dataset.id = rowCount;

  row.innerHTML = `
    <span class="row-index">${String(rowCount).padStart(2,'0')}</span>
    <input class="cell-input" type="text" placeholder="Description" value="${descVal}">
    <input class="cell-input cell-mono" type="number" placeholder="0" value="${aVal}">
    <input class="cell-input cell-mono" type="number" placeholder="0" value="${bVal}">
    <input class="cell-input cell-mono cell-formula" type="text" placeholder="A * B" value="${formulaVal}" spellcheck="false">
    <div class="result-cell result-empty">—</div>
    <button class="save-btn" title="Save row">💾</button>
    <button class="delete-btn" title="Remove row">✕</button>
  `;

  // attach input listeners
  row.querySelectorAll('input').forEach(inp => {
    inp.addEventListener('input', () => recalculate(row));
  });

  // attach save listener
  row.querySelector('.save-btn').addEventListener('click', () => {
    const description = row.querySelectorAll('input')[0].value;
    const value_a = parseFloat(row.querySelectorAll('input')[1].value) || 0;
    const value_b = parseFloat(row.querySelectorAll('input')[2].value) || 0;
    const formula = row.querySelectorAll('input')[3].value;

    if (!description || !formula) {
      alert('Please fill in Description and Formula before saving.');
      return;
    }

    saveToDB(description, value_a, value_b, formula);
    alert('Row saved to database!');
  });

  // attach delete listener
  row.querySelector('.delete-btn').addEventListener('click', () => {
    if (document.querySelectorAll('.row').length > 1) {
      row.remove();
      updateIndexes();
    }
  });

  tbody.appendChild(row);

  // calculate immediately if values exist
  if (aVal || bVal || formulaVal) recalculate(row);
  updateDeleteButtons();
}

function recalculate(row) {
  const a = parseFloat(row.querySelectorAll('input')[1].value) || 0;
  const b = parseFloat(row.querySelectorAll('input')[2].value) || 0;
  const formula = row.querySelectorAll('input')[3].value;
  const resultCell = row.querySelector('.result-cell');

  const { value, state } = evaluateFormula(formula, a, b);

  resultCell.textContent = value;
  resultCell.className = 'result-cell';

  if (state === 'ok')         resultCell.classList.add('result-ok');
  else if (state === 'error') resultCell.classList.add('result-error');
  else                        resultCell.classList.add('result-empty');
}

function updateIndexes() {
  document.querySelectorAll('.row').forEach((row, i) => {
    row.querySelector('.row-index').textContent = String(i + 1).padStart(2, '0');
  });
}

function updateDeleteButtons() {
  const rows = document.querySelectorAll('.row');
  rows.forEach(row => {
    row.querySelector('.delete-btn').disabled = rows.length === 1;
  });
}

function clearAll() {
  document.getElementById('table-body').innerHTML = '';
  rowCount = 0;
  addRow();
}

// seed with example rows and/or DB rows on page load
document.addEventListener('DOMContentLoaded', () => {
  const initialDataElement = document.getElementById('initial-data');
  let initialData = [];

  if (initialDataElement) {
    try {
      initialData = JSON.parse(initialDataElement.textContent || '[]');
    } catch (e) {
      console.error('Failed to parse initial data from template:', e);
      initialData = [];
    }
  }

  if (initialData.length > 0) {
    initialData.forEach(item => {
      addRow(item.description, item.value_a, item.value_b, item.formula);
    });
  } else {
    addRow('Project Beta Cost',  '1500',  '12',   'A * B');
    addRow('Marketing Budget',   '50000', '0.15', 'A * B + 500');
    addRow('Q3 Goal Percentage', '75',    '100',  '(A / B) * 100');
  }
});