"""Offline keyword helper for the local job-description import workflow."""

import csv
import re
import sqlite3
from collections import Counter


job_files = {
    'Junior Data Analyst': r'D:\...\Junior Data Analyst Requirements.txt',
    'Middle Data Analyst': r'D:\...\Middle Data Analyst Requirements.txt',
    'Senior Data Analyst': r'D:\...\Senior Data Analyst Requirements.txt',
    'Junior Full Stack Developer': r'D:\...\Junior Full Stack Developer.txt',
    'Middle Full Stack Developer': r'D:\...\Middle Full Stack Developer.txt',
    'Senior Full Stack Developer': r'D:\..\Senior Full Stack Developer.txt',
}

_STOP_WORDS = {
    'about', 'after', 'also', 'and', 'are', 'being', 'can', 'for', 'from', 'have',
    'into', 'its', 'more', 'our', 'that', 'the', 'their', 'this', 'those', 'with',
    'will', 'you', 'your', 'years', 'year', 'work', 'working', 'role', 'team',
}


def read_txt_file(file_path):
    try:
        with open(file_path, 'r', encoding='utf-8') as file:
            return file.read()
    except (OSError, UnicodeError) as error:
        print(f'Could not read {file_path}: {error}')
        return ''


def extract_keywords(text, limit=10):
    """Return frequent, locally extracted terms; no model or network call is used."""
    tokens = re.findall(r'(?u)\b[a-zA-Z][a-zA-Z0-9+#.-]{2,}\b', text.lower())
    positions = {}
    for index, token in enumerate(tokens):
        if token not in _STOP_WORDS and not token.isdigit():
            positions.setdefault(token, index)
    counts = Counter(token for token in tokens if token in positions)
    ordered = sorted(counts, key=lambda token: (-counts[token], positions[token]))
    return ', '.join(ordered[:limit])


def main():
    rows = []
    with sqlite3.connect('job_keywords.db') as connection:
        connection.execute('CREATE TABLE IF NOT EXISTS job_keywords (path TEXT PRIMARY KEY, job_keywords TEXT)')
        for job_title, file_path in job_files.items():
            content = read_txt_file(file_path)
            if not content:
                continue
            keywords = extract_keywords(content)
            rows.append((job_title, keywords))
            connection.execute(
                'INSERT OR REPLACE INTO job_keywords(path, job_keywords) VALUES (?, ?)',
                (job_title, keywords),
            )
            print(f'Processed locally: {job_title}')

    with open('job_keywords.csv', 'w', newline='', encoding='utf-8') as output:
        writer = csv.writer(output)
        writer.writerow(['path', 'job key words'])
        writer.writerows(rows)
    print('Keyword summary saved locally.')


if __name__ == '__main__':
    main()
