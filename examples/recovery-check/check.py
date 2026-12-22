import os
from collections import defaultdict
from importlib.metadata import version

from pyiceberg.catalog import load_catalog

catalog = load_catalog(
    'review',
    type='rest',
    uri=os.environ['REVIEW_REST'],
    token=os.environ['REVIEW_TOKEN'],
)
try:
    bronze = catalog.load_table('review.bronze').scan().to_arrow().to_pylist()
    silver = catalog.load_table('review.silver').scan().to_arrow().to_pylist()
    expected = int(os.environ['REVIEW_COUNT'])
    assert len(bronze) == expected, len(bronze)
    assert len({row['id'] for row in bronze}) == expected
    offsets = defaultdict(list)
    windows = defaultdict(lambda: [0, 0])
    for row in bronze:
        offsets[row['partition']].append(row['offset'])
        key = (row['customer'], row['event_ms'] // 60000 * 60000)
        windows[key][0] += row['cents']
        windows[key][1] += 1
    assert len(offsets) == 3
    for partition in offsets.values():
        assert sorted(partition) == list(range(expected // 3))
    actual = {}
    for row in silver:
        key = (row['customer'], row['window_start'])
        assert key not in actual, key
        actual[key] = [row['total'], row['n']]
    assert actual == dict(windows), (len(actual), len(windows))
    print('PyIceberg', version('pyiceberg'), len(bronze), len(silver), 'rows match')
finally:
    catalog.close()
