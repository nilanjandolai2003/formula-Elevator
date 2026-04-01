from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
import json
import ast
import operator as op
from .models import Calculation

SAFE_OPERATORS = {
    ast.Add: op.add,
    ast.Sub: op.sub,
    ast.Mult: op.mul,
    ast.Div: op.truediv,
    ast.Mod: op.mod,
    ast.UAdd: op.pos,
    ast.USub: op.neg,
}


def safe_eval(node, names):
    if isinstance(node, ast.Expression):
        return safe_eval(node.body, names)
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float)):
            return node.value
        raise ValueError('Invalid literal')
    if isinstance(node, ast.Name):
        if node.id in names:
            return names[node.id]
        raise ValueError(f'Unknown variable {node.id}')
    if isinstance(node, ast.BinOp):
        left = safe_eval(node.left, names)
        right = safe_eval(node.right, names)
        op_type = type(node.op)
        if op_type in SAFE_OPERATORS:
            return SAFE_OPERATORS[op_type](left, right)
        raise ValueError('Unsupported operator ' + str(op_type))
    if isinstance(node, ast.UnaryOp):
        operand = safe_eval(node.operand, names)
        op_type = type(node.op)
        if op_type in SAFE_OPERATORS:
            return SAFE_OPERATORS[op_type](operand)
        raise ValueError('Unsupported unary operator ' + str(op_type))
    raise ValueError('Unsupported expression type: ' + str(type(node)))


def evaluate_formula_to_result(formula, value_a, value_b):
    if not formula or not formula.strip():
        return None
    formula_norm = formula.strip().upper().replace('%', '/100')
    formula_norm = formula_norm.replace('A', str(value_a)).replace('B', str(value_b))
    try:
        parsed = ast.parse(formula_norm, mode='eval')
        result = safe_eval(parsed, {})
        if result is None or isinstance(result, bool):
            raise ValueError('Invalid result')
        return float(result)
    except Exception:
        return None


def index(request):
    data = list(Calculation.objects.values('description', 'value_a', 'value_b', 'formula', 'result'))
    return render(request, 'formula_app/index.html', {'data': data})

@csrf_exempt
def save_calculation(request):
    if request.method == 'POST':
        body = json.loads(request.body)
        value_a = float(body.get('value_a', 0))
        value_b = float(body.get('value_b', 0))
        formula = body.get('formula', '')
        result = evaluate_formula_to_result(formula, value_a, value_b)

        Calculation.objects.create(
            description=body.get('description', ''),
            value_a=value_a,
            value_b=value_b,
            formula=formula,
            result=result,
        )
        return JsonResponse({'status': 'saved', 'result': result})