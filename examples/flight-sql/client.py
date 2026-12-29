"""Check the same paid orders through a separate Flight SQL connection."""

import sys

import pyarrow as pa
from adbc_driver_flightsql import dbapi

uri, report = sys.argv[1:]
with dbapi.connect(uri, autocommit=True) as connection:
    with connection.cursor() as cursor:
        cursor.execute(report)
        orders = cursor.fetch_arrow_table()

assert orders.schema.field("order_id").type == pa.int64()
assert orders.to_pylist() == [
    {"order_id": 1, "cents": 1300, "note": None},
    {"order_id": 9007199254740993, "cents": 4200, "note": "café"},
]
print("Python ADBC verified both paid orders")
