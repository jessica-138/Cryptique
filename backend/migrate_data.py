
from sqlalchemy import create_engine, select, func, text
from database import engine as postgres_engine, Base
import models

# 1. Connect to the existing SQLite database
sqlite_engine = create_engine(
    "sqlite:///./password_manager.db",
    connect_args={"check_same_thread": False}
)

# 2. Get tables in foreign-key dependency order
tables = Base.metadata.sorted_tables

# 3. Copy data inside one PostgreSQL transaction
with sqlite_engine.connect() as source:
    with postgres_engine.begin() as target:

        # Make sure destination tables are empty
        for table in tables:
            count = target.execute(
                select(func.count()).select_from(table)
            ).scalar_one()

            if count != 0:
                raise RuntimeError(
                    f"Table {table.name} is not empty. "
                    "Migration stopped to avoid duplicates."
                )

        # Copy each table
        for table in tables:
            rows = source.execute(
                select(table)
            ).mappings().all()

            if rows:
                target.execute(
                    table.insert(),
                    [dict(row) for row in rows]
                )

            print(f"Copied {len(rows)} records from {table.name}")

        # Reset PostgreSQL auto-increment sequences
        for table in tables:
            primary_keys = list(table.primary_key.columns)

            if len(primary_keys) == 1:
                pk = primary_keys[0]

                if pk.autoincrement is not False and pk.type.python_type is int:
                    quoted_table = postgres_engine.dialect.identifier_preparer.quote(
                        table.name
                    )
                    quoted_column = postgres_engine.dialect.identifier_preparer.quote(
                        pk.name
                    )

                    target.execute(
                        text(f"""
                            SELECT setval(
                                pg_get_serial_sequence(
                                    :table_name, :column_name
                                ),
                                COALESCE(MAX({quoted_column}), 1),
                                MAX({quoted_column}) IS NOT NULL
                            )
                            FROM {quoted_table}
                        """),
                        {
                            "table_name": f"public.{table.name}",
                            "column_name": pk.name
                        }
                    )

print("Migration completed successfully!")
