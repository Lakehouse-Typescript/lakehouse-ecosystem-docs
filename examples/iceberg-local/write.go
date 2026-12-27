package main

import (
	"context"
	"fmt"
	"os"

	"github.com/apache/iceberg-go/catalog/hadoop"
	sql "github.com/iceberg-capybara/iceberg-go-sql"
)

func check(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "Usage: go run write.go <empty warehouse directory>")
		os.Exit(2)
	}
	ctx := context.Background()
	catalog, err := hadoop.NewCatalog(ctx, "local", os.Args[1], nil)
	check(err)
	defer func() { check(catalog.Close()) }()
	session := sql.NewSession()
	check(session.AttachCatalog("local", sql.NewIcebergCatalog(catalog)))
	for _, statement := range []string{
		"CREATE NAMESPACE db",
		"CREATE TABLE db.events (id BIGINT, kind STRING) USING ICEBERG",
		"INSERT INTO db.events VALUES (1, NULL), (9007199254740993, 'purchase')",
	} {
		_, err = session.Exec(ctx, statement)
		check(err)
	}
	result, err := session.Query(ctx, "SELECT id, kind FROM db.events ORDER BY id")
	check(err)
	fmt.Println(result.Rows)
}
