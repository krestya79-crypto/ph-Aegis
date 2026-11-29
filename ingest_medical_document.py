"""Ingest one locally obtained official source document into the persistent RAG store."""
import argparse

from rag.pipeline import ingest_file


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", help="Path to a PDF or TXT document")
    parser.add_argument("--title", required=True, help="Exact title printed in the source document")
    parser.add_argument("--authority", required=True, help="Issuing authority, e.g. Egyptian Drug Authority")
    parser.add_argument("--url", required=True, help="Original official publication URL")
    parser.add_argument("--published", default="", help="Publication date/year, if stated")
    parser.add_argument("--retrieved", default="", help="Date source document was downloaded (YYYY-MM-DD)")
    args = parser.parse_args()
    count = ingest_file(args.file, title=args.title, authority=args.authority, source_url=args.url,
                        published=args.published, retrieval_date=args.retrieved or None)
    print(f"Stored {count} passages")


if __name__ == "__main__":
    main()
