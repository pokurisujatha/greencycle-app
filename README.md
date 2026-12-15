# GreenCycle (`project_29`)

Complete full-stack doorstep recycling & scrap pickup platform built with **Django + Django REST Framework** (backend) and **React + Vite** (frontend).

## Quick Start in VS Code

Open **two terminals** inside the `project_29` folder:

### Terminal 1 — Backend (Port 8000)

**Windows PowerShell:**
```powershell
cd backend
python -m venv env
.\env\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py makemigrations scrap
python manage.py migrate
python manage.py seed_materials
python manage.py runserver 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv env
source env/bin/activate
pip install -r requirements.txt
python3 manage.py makemigrations scrap
python3 manage.py migrate
python3 manage.py seed_materials
python3 manage.py runserver 8000
```

### Terminal 2 — Frontend (Port 3000)
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

## Sample Accounts (`secret123`)
- **Meena** (`household`, Kukatpally, `is_address_verified=True`, balance `₹182.30`, pending `₹44.00`)
- **Kiran** (`household`, Madhapur, `is_address_verified=False` — receives 403 on hazardous items)
- **Ravi** (`collector`, Ravi Scrap Traders)
