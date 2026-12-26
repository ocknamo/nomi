FROM --platform=$BUILDPLATFORM golang:1.27 AS build
ARG TARGETOS TARGETARCH VERSION=dev
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -X main.version=$VERSION" -o /nomi .

FROM gcr.io/distroless/static-debian12
COPY --from=build /nomi /nomi
COPY eval /eval
ENTRYPOINT ["/nomi"]
CMD ["serve"]
