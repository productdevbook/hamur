self.onmessage = (event: MessageEvent<number>) => postMessage(event.data + 1)
