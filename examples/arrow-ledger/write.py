"""Write the same two record batches in both Arrow IPC formats."""

from decimal import Decimal
import pyarrow as pa

first = 2**53
instant = 1_700_000_000_000_000_000
ledger = pa.table({
    "id": pa.array([first + 1, first, first + 2], pa.int64()),
    "amount": pa.array([Decimal("0.000000001"),
                        Decimal("-12345678901234567890123456789.123456789"),
                        None], pa.decimal128(38, 9)),
    "posted": pa.array([instant + 2, instant + 1, None], pa.timestamp("ns", "Asia/Tokyo")),
})
for name, writer in [("ledger.arrow", pa.ipc.new_file), ("ledger.stream", pa.ipc.new_stream)]:
    with writer(name, ledger.schema) as sink:
        sink.write_table(ledger, max_chunksize=2)
