import fitz  # PyMuPDF

def extract_text_from_pdf(pdf_file) -> str:
    data = pdf_file.read() if hasattr(pdf_file, "read") else open(pdf_file, "rb").read()
    doc = fitz.open(stream=data, filetype="pdf")
    text = ""
    for page in doc:
        text += page.get_text("text")
    return text
