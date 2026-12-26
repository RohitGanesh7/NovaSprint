import os
import sys
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Get URL from .env
DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    print("Error: DATABASE_URL not found in .env")
    sys.exit(1)

# SQLAlchemy might need postgresql+psycopg2 if postgresql:// is not enough depending on the version
# but postgresql:// defaults to psycopg2 usually.

print(f"Connecting to {DATABASE_URL}")
engine = create_engine(DATABASE_URL)

try:
    with engine.begin() as conn:
        # Query to find all tables and their primary key columns
        query = text("""
            SELECT 
                t.table_name,
                kcu.column_name
            FROM 
                information_schema.tables t
            JOIN 
                information_schema.table_constraints tc 
                ON t.table_name = tc.table_name 
                AND t.table_schema = tc.table_schema
            JOIN 
                information_schema.key_column_usage kcu 
                ON tc.constraint_name = kcu.constraint_name 
                AND tc.table_schema = kcu.table_schema
            WHERE 
                tc.constraint_type = 'PRIMARY KEY' 
                AND t.table_schema = 'public'
                AND t.table_type = 'BASE TABLE'
        """)
        
        result = conn.execute(query)
        tables_processed = 0
        
        for row in result:
            table_name = row[0]
            column_name = row[1]
            
            try:
                # Check if there's a sequence for this table's column
                seq_query = text(f"SELECT pg_get_serial_sequence('{table_name}', '{column_name}')")
                seq_name = conn.execute(seq_query).scalar()
                
                if seq_name:
                    print(f"Resetting sequence {seq_name} for table '{table_name}'")
                    reset_query = text(f"SELECT setval('{seq_name}', coalesce(max({column_name}), 0) + 1, false) FROM {table_name};")
                    conn.execute(reset_query)
                    tables_processed += 1
            except Exception as e:
                print(f"  -> Error processing {table_name}.{column_name}: {e}")
                
        print(f"Successfully processed {tables_processed} sequences.")
except Exception as e:
    print(f"Failed: {e}")
