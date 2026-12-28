FROM --platform=$BUILDPLATFORM golang:1.27 AS build
ARG TARGETOS TARGETARCH VERSION=dev
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -X main.version=$VERSION" -o /nomi .
# 配るときに著作権の表示を付けるよう求めるライブラリがあるため、実行ファイルに入るもののライセンス文を集める。
RUN mkdir /licenses && cp LICENSE /licenses/nomi && cp third_party/opencc/LICENSE /licenses/opencc && cp -r third_party/anyzap /licenses/anyzap && cp "$(go env GOROOT)/LICENSE" /licenses/go \
	&& CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go list -deps -f '{{with .Module}}{{if not .Main}}{{.Path}} {{.Dir}}{{end}}{{end}}' . | sort -u \
	| while read -r path dir; do \
		mkdir -p "/licenses/$path" && cd "$dir" && find . -type f \( -iname 'licen[sc]e*' -o -iname 'copying*' -o -iname 'notice*' -o -iname 'patents*' \) ! -name '*.go' -exec cp --parents {} "/licenses/$path" \; ; \
		[ -n "$(ls "/licenses/$path")" ] || { echo "$path のライセンス文が見つからない" >&2; exit 1; }; \
	done

FROM gcr.io/distroless/static-debian12
COPY --from=build /nomi /nomi
COPY --from=build /licenses /licenses
COPY eval /eval
ENTRYPOINT ["/nomi"]
CMD ["serve"]
