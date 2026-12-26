"""
Fix for team_name column cache issue

The column exists in DB but SQLAlchemy doesn't see it.
This script will verify and refresh the connection.
"""

import os
import sys
from sqlalchemy import create_engine, text, inspect
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    print("❌ ERROR: DATABASE_URL not found")
    sys.exit(1)

print("🔍 Checking database schema...")

try:
    engine = create_engine(DATABASE_URL)
    
    with engine.connect() as conn:
        # Check what columns actually exist
        result = conn.execute(text("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'users'
            ORDER BY ordinal_position
        """))
        
        columns = [row[0] for row in result]
        
        print("\n📋 Current columns in 'users' table:")
        for col in columns:
            marker = "✅" if col == "team_name" else "  "
            print(f"  {marker} {col}")
        
        if "team_name" in columns:
            print("\n✅ team_name column EXISTS in database!")
            print("\n🔧 Issue: SQLAlchemy cache problem")
            print("\nSOLUTION:")
            print("1. Stop your FastAPI server completely")
            print("2. Close your database client (DBeaver, pgAdmin, etc)")
            print("3. Restart your FastAPI server")
            print("4. Try again")
            
            print("\n💡 Alternative: Clear SQLAlchemy metadata cache")
            print("   Add this to your main.py or database.py:")
            print("   from sqlalchemy import MetaData")
            print("   metadata = MetaData()")
            print("   metadata.clear()")
            
        else:
            print("\n❌ team_name column DOES NOT exist!")
            print("\n🔧 Run the migration:")
            
            # Try to add it
            try:
                conn.execute(text("""
                    ALTER TABLE users ADD COLUMN team_name VARCHAR(255) NULL
                """))
                conn.commit()
                print("✅ Column added successfully!")
                
                conn.execute(text("""
                    CREATE INDEX IF NOT EXISTS idx_users_team_name ON users(team_name)
                """))
                conn.commit()
                print("✅ Index created successfully!")
                
            except Exception as e:
                if "already exists" in str(e).lower():
                    print("⚠️  Column already exists (cache issue)")
                else:
                    print(f"❌ Error: {e}")
                    
        # Test a simple query
        print("\n🧪 Testing query...")
        try:
            result = conn.execute(text("SELECT id, name, email, team_name FROM users LIMIT 1"))
            row = result.fetchone()
            if row:
                print(f"✅ Query successful! Sample: {row[1]} - Team: {row[3] if row[3] else 'No team'}")
            else:
                print("✅ Query successful! (No users in table)")
        except Exception as e:
            print(f"❌ Query failed: {e}")
            
except Exception as e:
    print(f"\n❌ Error: {e}")
    sys.exit(1)

print("\n" + "="*60)
print("RECOMMENDATIONS:")
print("="*60)
print("1. RESTART your FastAPI application completely")
print("2. CLOSE any open database connections/clients")
print("3. If still failing, try: DROP/RECREATE the column:")
print("   ALTER TABLE users DROP COLUMN IF EXISTS team_name;")
print("   ALTER TABLE users ADD COLUMN team_name VARCHAR(255) NULL;")
print("="*60)