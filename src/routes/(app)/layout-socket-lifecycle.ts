type LifecycleHook = (callback: () => void) => void;

type SocketLifecycleDependencies = {
onMount: LifecycleHook;
onDestroy: LifecycleHook;
connectSocket: () => void;
disconnectSocket: () => void;
};

export function wireSocketLifecycle({
onMount,
onDestroy,
connectSocket,
disconnectSocket
}: SocketLifecycleDependencies): void {
onMount(() => {
connectSocket();
});

onDestroy(() => {
disconnectSocket();
});
}
