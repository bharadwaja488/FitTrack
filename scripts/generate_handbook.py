import os
from pathlib import Path
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx2pdf import convert

PROJECT_ROOT = Path(r'E:\\My_Projects\\FitTrack')
OUTPUT_DIR = PROJECT_ROOT / 'docs' / 'interview-preparation'
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def read_file(p, limit=2000):
    try:
        text = p.read_text(encoding='utf-8')
        return text[:limit]
    except Exception as e:
        return f'<<Unable to read {p.name}: {e}>>'

def add_heading(doc, text, level):
    doc.add_heading(text, level=level)

def add_paragraph(doc, text):
    doc.add_paragraph(text)

def add_code_block(doc, code):
    paragraph = doc.add_paragraph()
    run = paragraph.add_run(code)
    font = run.font
    font.name = 'Courier New'
    font.size = Pt(9)

# Create document
doc = Document()
# Title page
title = doc.add_heading('FitTrack Interview Preparation Handbook', 0)
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
add_paragraph(doc, f'Generated on: {os.getenv("DATE", "2026-11-26")}')
add_paragraph(doc, '')
doc.add_page_break()
# TOC placeholder
add_heading(doc, 'Table of Contents', level=1)
add_paragraph(doc, '*(To be generated in Word using References → Table of Contents)*')
doc.add_page_break()

chapters = [
    "Project Overview",
    "Architecture Overview",
    "Backend Design & Implementation",
    "Frontend Design & Implementation",
    "Database Schema & Migrations",
    "Authentication & Authorization",
    "Health & Metrics Calculations",
    "Goal & Weight Tracking Logic",
    "Rate Limiting & Redis Integration",
    "Testing Strategy (Backend & Frontend)",
    "Deployment & CI/CD Pipeline",
    "Security & Secret Management",
    "Error Handling & Logging",
    "Performance Optimizations",
    "Configuration & Environment Management",
    "Future Enhancements & Roadmap",
    "Appendices (Diagrams, API Spec, Glossary)"
]

for idx, chap in enumerate(chapters, 1):
    add_heading(doc, f"{idx}. {chap}", level=1)
    add_paragraph(doc, f"*This section describes the {chap.lower()} as implemented in the FitTrack codebase.*")
    # Insert relevant snippets
    if chap == "Project Overview":
        readme_path = PROJECT_ROOT / 'README.md'
        if readme_path.exists():
            add_paragraph(doc, 'README excerpt:')
            add_code_block(doc, read_file(readme_path, 3000))
    elif chap == "Backend Design & Implementation":
        for file_name in ['__init__.py', 'auth.py', 'database.py', 'extensions.py']:
            p = PROJECT_ROOT / 'backend' / 'app' / file_name
            if p.exists():
                add_paragraph(doc, f'backend/app/{file_name}:')
                add_code_block(doc, read_file(p, 2500))
    elif chap == "Frontend Design & Implementation":
        for file_name in ['App.jsx', 'AuthContext.jsx', 'services/api.js']:
            p = PROJECT_ROOT / 'frontend' / 'src' / file_name
            if p.exists():
                add_paragraph(doc, f'frontend/src/{file_name}:')
                add_code_block(doc, read_file(p, 2500))
    elif chap == "Database Schema & Migrations":
        mig_dir = PROJECT_ROOT / 'backend' / 'migrations'
        if mig_dir.exists():
            add_paragraph(doc, 'Migration files:')
            for mig in sorted(mig_dir.iterdir())[:10]:
                add_paragraph(doc, f'- {mig.name}')
    elif chap == "Authentication & Authorization":
        auth_path = PROJECT_ROOT / 'backend' / 'app' / 'auth.py'
        if auth_path.exists():
            add_paragraph(doc, 'backend/app/auth.py:')
            add_code_block(doc, read_file(auth_path, 3000))
    elif chap == "Testing Strategy (Backend & Frontend)":
        for side, test_dir in [('Backend', PROJECT_ROOT / 'backend' / 'tests'), ('Frontend', PROJECT_ROOT / 'frontend' / 'tests')]:
            if test_dir.exists():
                add_paragraph(doc, f'{side} test modules:')
                for tf in sorted(test_dir.glob('test_*.py'))[:5]:
                    add_paragraph(doc, f'- {tf.name}')
    elif chap == "Deployment & CI/CD Pipeline":
        render_path = PROJECT_ROOT / 'render.yaml'
        if render_path.exists():
            add_paragraph(doc, 'render.yaml:')
            add_code_block(doc, read_file(render_path, 3000))
    elif chap == "Security & Secret Management":
        gitignore_path = PROJECT_ROOT / '.gitignore'
        if gitignore_path.exists():
            add_paragraph(doc, '.gitignore (ensures secrets are not committed):')
            add_code_block(doc, read_file(gitignore_path, 2000))
    elif chap == "Appendices (Diagrams, API Spec, Glossary)":
        add_paragraph(doc, '*Add generated diagrams, API specifications (e.g., OpenAPI), and glossary here.*')
    doc.add_page_break()

# Save DOCX
docx_path = OUTPUT_DIR / 'FitTrack_Interview_Handbook.docx'
doc.save(str(docx_path))
print('DOCX saved to', docx_path)
# Convert to PDF
try:
    pdf_path = OUTPUT_DIR / 'FitTrack_Interview_Handbook.pdf'
    convert(str(docx_path), str(pdf_path))
    print('PDF saved to', pdf_path)
except Exception as e:
    print('PDF conversion error:', e)
